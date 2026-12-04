# Terraform Scripts & Examples

Infrastructure as Code for AWS and GCP. Covers VPCs, compute instances, databases, DNS, load balancers, and more.

> ⚠️ **These examples create billed resources.** Running `terraform apply` costs money until you run `terraform destroy`. Run `terraform plan` first and check the current prices of your provider.
>
> ⚠️ **`terraform destroy` deletes the database and its data.** The examples keep no final copy (`skip_final_snapshot = true` on AWS, `deletion_protection = false`), and automatic backups go away with the database. Export anything you want to keep first.

---

## Table of Contents

- [Terraform Basics](#terraform-basics)
- [AWS Full Web Stack](#aws-full-web-stack)
- [GCP Full Web Stack](#gcp-full-web-stack)
- [Shared Patterns](#shared-patterns)
- [State Management](#state-management)
- [Tips](#tips)

---

## Terraform Basics

### Install Terraform

```bash
# macOS
brew install terraform

# Linux
sudo apt-get update && sudo apt-get install -y gnupg software-properties-common
wget -O- https://apt.releases.hashicorp.com/gpg | gpg --dearmor | sudo tee /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] https://apt.releases.hashicorp.com $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install terraform
```

---

### Core Commands

```bash
terraform init          # Initialize working directory, download providers
terraform plan          # Preview changes
terraform apply         # Apply changes
terraform destroy       # Tear down everything
terraform fmt           # Format .tf files
terraform validate      # Validate configuration
terraform output        # Show output values
terraform state list    # List resources in state
terraform state show ADDRESS  # Show details of a resource
```

---

### Project Structure

```txt
project/
├── main.tf             # Primary resources
├── variables.tf        # Input variables
├── outputs.tf          # Output values
├── providers.tf        # Provider configuration
├── terraform.tfvars    # Variable values (DO NOT commit secrets)
└── modules/
    ├── networking/
    ├── compute/
    └── database/
```

---

## AWS Full Web Stack

**Billed resources in this stack:**

| Resource | Billed for |
| --- | --- |
| EC2 instance and its disk | running time, and the disk as long as it exists |
| RDS PostgreSQL | running time and storage |
| Public IPv4 address (Elastic IP) | every hour |
| Route53 | the hosted zone and the queries to it |
| Application Load Balancer, only with `enable_alb = true` | every hour and by use |

Data sent out to the internet is billed too. See [AWS pricing](https://aws.amazon.com/pricing/).

A complete example: VPC → EC2 instance with Docker → RDS PostgreSQL → Route53 DNS.

By default the instance answers HTTP and HTTPS itself, and SSL comes from Certbot, for example with the Ansible playbooks.

### Optional load balancer, and what it costs

Setting `enable_alb = true` adds an Application Load Balancer that handles SSL with an AWS certificate. **It is billed for every hour it exists, even with no traffic, plus a charge that grows with use.** Check the current [Elastic Load Balancing pricing](https://aws.amazon.com/elasticloadbalancing/pricing/) for your region first. The rest of this stack is billed too, so run `terraform destroy` when you are done trying it.

With the load balancer on, the instance only needs to answer HTTP on port 80. Skip the Certbot step (`--skip-tags ssl`).

### providers.tf

```hcl
terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}
```

### variables.tf

```hcl
variable "aws_region" {
  default = "eu-west-1"
}

variable "project_name" {
  default = "myapp"
}

variable "domain_name" {
  description = "Your domain (e.g. example.com)"
  type        = string
}

variable "db_username" {
  description = "Database master username"
  type        = string
  sensitive   = true
}

variable "db_password" {
  description = "Database master password"
  type        = string
  sensitive   = true
}

variable "instance_type" {
  default = "t3.small"
}

variable "ssh_public_key" {
  description = "Path to SSH public key"
  default     = "~/.ssh/id_ed25519.pub"
}

variable "ssh_allowed_cidr" {
  description = "Address range allowed to use SSH, such as your own address with /32"
  type        = string
}

variable "enable_alb" {
  description = "Add a load balancer that handles SSL. Costs extra for every hour it exists"
  type        = bool
  default     = false
}
```

### VPC & Networking

```hcl
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${var.project_name}-vpc" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project_name}-igw" }
}

resource "aws_subnet" "public_a" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = "${var.aws_region}a"
  map_public_ip_on_launch = true
  tags                    = { Name = "${var.project_name}-public-a" }
}

resource "aws_subnet" "public_b" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.2.0/24"
  availability_zone       = "${var.aws_region}b"
  map_public_ip_on_launch = true
  tags                    = { Name = "${var.project_name}-public-b" }
}

resource "aws_subnet" "private_a" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.10.0/24"
  availability_zone = "${var.aws_region}a"
  tags              = { Name = "${var.project_name}-private-a" }
}

resource "aws_subnet" "private_b" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.11.0/24"
  availability_zone = "${var.aws_region}b"
  tags              = { Name = "${var.project_name}-private-b" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = { Name = "${var.project_name}-public-rt" }
}

resource "aws_route_table_association" "public_a" {
  subnet_id      = aws_subnet.public_a.id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "public_b" {
  subnet_id      = aws_subnet.public_b.id
  route_table_id = aws_route_table.public.id
}
```

### Security Groups

```hcl
resource "aws_security_group" "alb" {
  count  = var.enable_alb ? 1 : 0
  name   = "${var.project_name}-alb-sg"
  vpc_id = aws_vpc.main.id

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project_name}-alb-sg" }
}

resource "aws_security_group" "web" {
  name   = "${var.project_name}-web-sg"
  vpc_id = aws_vpc.main.id

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.ssh_allowed_cidr]
  }

  # Open to everyone, or only to the load balancer when there is one
  ingress {
    description     = "HTTP"
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    cidr_blocks     = var.enable_alb ? null : ["0.0.0.0/0"]
    security_groups = var.enable_alb ? aws_security_group.alb[*].id : null
  }

  dynamic "ingress" {
    for_each = var.enable_alb ? [] : [443]

    content {
      description = "HTTPS"
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project_name}-web-sg" }
}

resource "aws_security_group" "db" {
  name   = "${var.project_name}-db-sg"
  vpc_id = aws_vpc.main.id

  ingress {
    description     = "PostgreSQL from web servers"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.web.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project_name}-db-sg" }
}
```

### EC2 Instance (Docker Host)

```hcl
resource "aws_key_pair" "deployer" {
  key_name   = "${var.project_name}-key"
  public_key = file(var.ssh_public_key)
}

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }
}

resource "aws_instance" "web" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.deployer.key_name
  subnet_id              = aws_subnet.public_a.id
  vpc_security_group_ids = [aws_security_group.web.id]

  user_data = <<-EOF
    #!/bin/bash
    set -e
    apt-get update
    apt-get install -y ca-certificates curl gnupg
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | tee /etc/apt/sources.list.d/docker.list
    apt-get update
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    systemctl enable docker
    usermod -aG docker ubuntu
  EOF

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  tags = { Name = "${var.project_name}-web" }
}

resource "aws_eip" "web" {
  instance = aws_instance.web.id
  domain   = "vpc"
  tags     = { Name = "${var.project_name}-eip" }
}
```

### RDS PostgreSQL

```hcl
resource "aws_db_subnet_group" "main" {
  name       = "${var.project_name}-db-subnet"
  subnet_ids = [aws_subnet.private_a.id, aws_subnet.private_b.id]
  tags       = { Name = "${var.project_name}-db-subnet" }
}

resource "aws_db_instance" "postgres" {
  identifier             = "${var.project_name}-db"
  engine                 = "postgres"
  engine_version         = "15"
  instance_class         = "db.t3.micro"
  allocated_storage      = 20
  storage_type           = "gp3"
  db_name                = "appdb"
  username               = var.db_username
  password               = var.db_password
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  skip_final_snapshot    = true
  publicly_accessible    = false

  tags = { Name = "${var.project_name}-db" }
}
```

### Route53 DNS

The name points to the instance, or to the load balancer when there is one.

```hcl
data "aws_route53_zone" "main" {
  name = var.domain_name
}

resource "aws_route53_record" "web" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = var.domain_name
  type    = "A"
  ttl     = var.enable_alb ? null : 300
  records = var.enable_alb ? null : [aws_eip.web.public_ip]

  dynamic "alias" {
    for_each = aws_lb.web

    content {
      name                   = alias.value.dns_name
      zone_id                = alias.value.zone_id
      evaluate_target_health = true
    }
  }
}

resource "aws_route53_record" "www" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "www.${var.domain_name}"
  type    = "CNAME"
  ttl     = 300
  records = [var.domain_name]
}
```

### ACM Certificate (only with the load balancer)

```hcl
resource "aws_acm_certificate" "main" {
  count                     = var.enable_alb ? 1 : 0
  domain_name               = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  tags = { Name = "${var.project_name}-cert" }
}

resource "aws_route53_record" "cert_validation" {
  # The names are known in advance, the values only once the certificate exists
  for_each = toset(var.enable_alb ? [var.domain_name, "*.${var.domain_name}"] : [])

  # The name and the wildcard share one validation record
  allow_overwrite = true

  zone_id = data.aws_route53_zone.main.zone_id
  name    = one([for o in aws_acm_certificate.main[0].domain_validation_options : o.resource_record_name if o.domain_name == each.key])
  type    = one([for o in aws_acm_certificate.main[0].domain_validation_options : o.resource_record_type if o.domain_name == each.key])
  ttl     = 60
  records = [one([for o in aws_acm_certificate.main[0].domain_validation_options : o.resource_record_value if o.domain_name == each.key])]
}

resource "aws_acm_certificate_validation" "main" {
  count                   = var.enable_alb ? 1 : 0
  certificate_arn         = aws_acm_certificate.main[0].arn
  validation_record_fqdns = [for record in aws_route53_record.cert_validation : record.fqdn]
}
```

### Application Load Balancer (optional, billed by the hour)

```hcl
resource "aws_lb" "web" {
  count              = var.enable_alb ? 1 : 0
  name               = "${var.project_name}-alb"
  load_balancer_type = "application"
  security_groups    = aws_security_group.alb[*].id
  subnets            = [aws_subnet.public_a.id, aws_subnet.public_b.id]

  tags = { Name = "${var.project_name}-alb" }
}

resource "aws_lb_target_group" "web" {
  count    = var.enable_alb ? 1 : 0
  name     = "${var.project_name}-tg"
  port     = 80
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id

  health_check {
    path    = "/"
    matcher = "200-399"
  }
}

resource "aws_lb_target_group_attachment" "web" {
  count            = var.enable_alb ? 1 : 0
  target_group_arn = aws_lb_target_group.web[0].arn
  target_id        = aws_instance.web.id
  port             = 80
}

resource "aws_lb_listener" "http" {
  count             = var.enable_alb ? 1 : 0
  load_balancer_arn = aws_lb.web[0].arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"

    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_listener" "https" {
  count             = var.enable_alb ? 1 : 0
  load_balancer_arn = aws_lb.web[0].arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.main[0].certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web[0].arn
  }
}
```

### outputs.tf

```hcl
output "web_public_ip" {
  value = aws_eip.web.public_ip
}

output "load_balancer" {
  value = one(aws_lb.web[*].dns_name)
}

output "db_endpoint" {
  value = aws_db_instance.postgres.endpoint
}

output "domain" {
  value = var.domain_name
}

output "ssh_command" {
  value = "ssh ubuntu@${aws_eip.web.public_ip}"
}
```

---

## GCP Full Web Stack

**Billed resources in this stack:**

| Resource | Billed for |
| --- | --- |
| Compute Engine instance and its disk | running time, and the disk as long as it exists |
| Cloud SQL PostgreSQL | running time, storage and backups |
| Static public IP address | the time it is reserved |
| Cloud DNS | the managed zone and the queries to it |

Data sent out to the internet is billed too. See [Google Cloud pricing](https://cloud.google.com/pricing).

Equivalent stack on Google Cloud: VPC → GCE instance with Docker → Cloud SQL PostgreSQL → Cloud DNS.

### providers.tf

```hcl
terraform {
  required_version = ">= 1.5"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.gcp_project_id
  region  = var.gcp_region
  zone    = var.gcp_zone
}
```

### variables.tf

```hcl
variable "gcp_project_id" {
  description = "GCP project ID"
  type        = string
}

variable "gcp_region" {
  default = "europe-west1"
}

variable "gcp_zone" {
  default = "europe-west1-b"
}

variable "project_name" {
  default = "myapp"
}

variable "domain_name" {
  description = "Your domain (e.g. example.com)"
  type        = string
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "machine_type" {
  default = "e2-small"
}

variable "ssh_public_key" {
  description = "Path to SSH public key"
  default     = "~/.ssh/id_ed25519.pub"
}

variable "ssh_user" {
  default = "deploy"
}

variable "ssh_allowed_cidr" {
  description = "Address range allowed to use SSH, such as your own address with /32"
  type        = string
}
```

### VPC & Networking

```hcl
resource "google_compute_network" "main" {
  name                    = "${var.project_name}-vpc"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "public" {
  name          = "${var.project_name}-public"
  ip_cidr_range = "10.0.1.0/24"
  region        = var.gcp_region
  network       = google_compute_network.main.id
}

resource "google_compute_subnetwork" "private" {
  name          = "${var.project_name}-private"
  ip_cidr_range = "10.0.10.0/24"
  region        = var.gcp_region
  network       = google_compute_network.main.id
  purpose       = "PRIVATE"
}
```

### Firewall Rules

```hcl
resource "google_compute_firewall" "allow_ssh" {
  name    = "${var.project_name}-allow-ssh"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = [var.ssh_allowed_cidr]
  target_tags   = ["web"]
}

resource "google_compute_firewall" "allow_http_https" {
  name    = "${var.project_name}-allow-http-https"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["web"]
}
```

### GCE Instance (Docker Host)

```hcl
resource "google_compute_address" "web" {
  name   = "${var.project_name}-ip"
  region = var.gcp_region
}

resource "google_compute_instance" "web" {
  name         = "${var.project_name}-web"
  machine_type = var.machine_type
  zone         = var.gcp_zone
  tags         = ["web"]

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2204-lts"
      size  = 20
      type  = "pd-ssd"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.public.id
    access_config {
      nat_ip = google_compute_address.web.address
    }
  }

  metadata = {
    ssh-keys = "${var.ssh_user}:${file(var.ssh_public_key)}"
  }

  metadata_startup_script = <<-EOF
    #!/bin/bash
    set -e
    apt-get update
    apt-get install -y ca-certificates curl gnupg
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | tee /etc/apt/sources.list.d/docker.list
    apt-get update
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    systemctl enable docker
    usermod -aG docker ${var.ssh_user}
  EOF
}
```

### Cloud SQL PostgreSQL

A database with a private address needs a private connection between your network and Google's services. Enable the Service Networking API (`servicenetworking.googleapis.com`) first.

```hcl
resource "google_compute_global_address" "private_services" {
  name          = "${var.project_name}-private-services"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.main.id
}

resource "google_service_networking_connection" "private_services" {
  network                 = google_compute_network.main.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_services.name]
}

resource "google_sql_database_instance" "postgres" {
  name             = "${var.project_name}-db"
  database_version = "POSTGRES_15"
  region           = var.gcp_region
  depends_on       = [google_service_networking_connection.private_services]

  settings {
    tier = "db-f1-micro"

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.main.id
    }

    backup_configuration {
      enabled = true
    }
  }

  deletion_protection = false
}

resource "google_sql_database" "appdb" {
  name     = "appdb"
  instance = google_sql_database_instance.postgres.name
}

resource "google_sql_user" "app" {
  name     = "appuser"
  instance = google_sql_database_instance.postgres.name
  password = var.db_password
}
```

### Cloud DNS

```hcl
resource "google_dns_managed_zone" "main" {
  name     = "${var.project_name}-zone"
  dns_name = "${var.domain_name}."
}

resource "google_dns_record_set" "web" {
  name         = "${var.domain_name}."
  type         = "A"
  ttl          = 300
  managed_zone = google_dns_managed_zone.main.name
  rrdatas      = [google_compute_address.web.address]
}

resource "google_dns_record_set" "www" {
  name         = "www.${var.domain_name}."
  type         = "CNAME"
  ttl          = 300
  managed_zone = google_dns_managed_zone.main.name
  rrdatas      = ["${var.domain_name}."]
}
```

### outputs.tf

```hcl
output "web_public_ip" {
  value = google_compute_address.web.address
}

output "db_connection" {
  value = google_sql_database_instance.postgres.connection_name
}

output "domain" {
  value = var.domain_name
}

output "ssh_command" {
  value = "ssh ${var.ssh_user}@${google_compute_address.web.address}"
}

output "dns_nameservers" {
  value = google_dns_managed_zone.main.name_servers
}
```

---

## Shared Patterns

### terraform.tfvars example

```hcl
# AWS
aws_region   = "eu-west-1"
project_name = "myapp"
domain_name  = "example.com"
db_username  = "appuser"
db_password  = "change-me-to-something-secure"
enable_alb   = false # true adds a load balancer, billed by the hour

# Both: your own public address
ssh_allowed_cidr = "203.0.113.4/32"

# GCP
gcp_project_id = "my-project-123456"
gcp_region     = "europe-west1"
gcp_zone       = "europe-west1-b"
```

> Never commit `terraform.tfvars` with real secrets. Use environment variables or a secrets manager instead.

---

### .gitignore for Terraform

```gitignore
*.tfstate
*.tfstate.*
*.tfvars
.terraform/
crash.log
override.tf
override.tf.json
*_override.tf
*_override.tf.json
```

Commit `.terraform.lock.hcl`: it keeps everyone on the same provider versions.

---

## State Management

### Remote State with S3 (AWS)

```hcl
terraform {
  backend "s3" {
    bucket         = "myapp-terraform-state"
    key            = "prod/terraform.tfstate"
    region         = "eu-west-1"
    encrypt        = true
    dynamodb_table = "terraform-locks"
  }
}
```

### Remote State with GCS (GCP)

```hcl
terraform {
  backend "gcs" {
    bucket = "myapp-terraform-state"
    prefix = "prod"
  }
}
```

---

## Tips

- Always run `terraform plan` before `apply`
- Use workspaces or separate directories for dev/staging/prod
- Tag everything for easier cleanup and cost tracking
- Use `terraform import` to bring existing resources under management
- Store state remotely with locking to avoid conflicts
- Use `-target=resource` to apply a single resource during debugging
- Set `deletion_protection = true` on databases in production
