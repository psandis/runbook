# Useful Bash Scripts Collection

A curated collection of handy bash one-liners and scripts for everyday system administration and development tasks.

---

## Table of Contents

- [File Operations](#file-operations)
- [Disk Usage & Storage](#disk-usage--storage)
- [Security & Passwords](#security--passwords)
- [Search & Grep](#search--grep)
- [Text Processing](#text-processing)
- [Sample Files](#sample-files)
- [grep: find lines](#grep-find-lines)
- [awk: work with columns](#awk-work-with-columns)
- [tee: see and save at the same time](#tee-see-and-save-at-the-same-time)
- [sed: change text on the way](#sed-change-text-on-the-way)
- [sort, uniq, cut and friends](#sort-uniq-cut-and-friends)
- [find and xargs: act on many files](#find-and-xargs-act-on-many-files)
- [Combinations worth keeping](#combinations-worth-keeping)
- [Live logs](#live-logs)
- [jq: work with JSON](#jq-work-with-json)
- [ripgrep: a faster search](#ripgrep-a-faster-search)
- [System Monitoring](#system-monitoring)
- [System Information](#system-information)
- [Network & Processes](#network--processes)
- [Archive & Compression](#archive--compression)
- [User Management](#user-management)
- [Git Operations](#git-operations)

---

## File Operations

### Find Unique File Extensions

Find every file and list only the unique file extensions in the current directory tree.

```bash
find . -type f -name "*.*" | awk -F. '{print $NF}' | sort -u
```

**Example output:**
```
js
md
txt
log
```

---

### Empty a Log File

Quickly empty a log or text file without deleting it. ⚠️ **Make sure you have backups!**

```bash
cat /dev/null > /path/to/file.log
```

---

### Find Large Files

Search for files larger than a specific size (example: 500 MB). Useful for identifying files consuming disk space.

```bash
find / -type f -size +500000k -exec ls -lh {} \; | awk '{ print $9 ": " $5 }'
```

**Parameters:**
- `+500000k` = files larger than 500 MB
- Adjust the size value as needed (e.g., `+1000000k` for 1 GB)

---

## Disk Usage & Storage

### Check Directory Size

Display the size of directories in the current location, sorted by size.

```bash
du -sh * | sort -h
```

**Options:**
- `-s` = summary (total for each directory)
- `-h` = human-readable format (KB, MB, GB)
- `sort -h` = sort by human-readable numbers

---

### Top 10 Largest Directories

Find the 10 largest directories from the current location.

```bash
du -h | sort -rh | head -10
```

---

### Check Disk Space Usage

Display disk space usage for all mounted filesystems.

```bash
df -h
```

**Show specific filesystem:**
```bash
df -h /home
```

---

### Find Duplicate Files

Find duplicate files based on MD5 checksum.

```bash
find . -type f -exec md5sum {} \; | sort | uniq -w32 -dD
```

---

### Monitor Disk I/O in Real-Time

Watch disk I/O statistics in real-time.

```bash
iostat -x 2
```

**Parameters:**
- `2` = refresh every 2 seconds
- `-x` = extended statistics

---

### Check Inode Usage

Check inode usage (useful when disk shows space but can't create files).

```bash
df -i
```

---

## Security & Passwords

### Generate Random Password

Generate a random password with a specified length (default: 20 characters). Uses uppercase, lowercase letters, numbers, and underscores.

**Add to `~/.bashrc`:**

```bash
genpasswrd() {
    local l=$1
    [ "$l" == "" ] && l=20
    LC_ALL=C tr -dc A-Za-z0-9_ < /dev/urandom | head -c ${l} | xargs
}
```

**Usage:**

```bash
# Generate 16-character password
genpasswrd 16

# Generate default 20-character password
genpasswrd
```

**Standalone version (without function):**

```bash
# Change 20 to the desired length. On macOS write LC_ALL=C tr
tr -dc A-Za-z0-9_ < /dev/urandom | head -c 20 | xargs
```

---

### MD5 Encrypt Password

Generate an MD5 hash of a plaintext password.

```bash
echo -n "your_plaintext_password" | md5sum -
```

> **Note:** MD5 is not recommended for secure password storage. Consider using bcrypt, scrypt, or Argon2 for production systems.

---

### SHA256 Hash Generation

Generate a SHA256 hash (more secure than MD5).

```bash
echo -n "your_plaintext_password" | sha256sum
```

---

### Generate SSH Key Pair

Generate a new SSH key pair for secure authentication.

```bash
ssh-keygen -t ed25519 -C "your_email@example.com"
```

**For RSA (4096-bit):**
```bash
ssh-keygen -t rsa -b 4096 -C "your_email@example.com"
```

---

### Check File Permissions Recursively

Find files that anyone may write to.

```bash
find . -type f -perm -o=w
```

**Remove that permission and keep the others:**
```bash
find . -type f -perm -o=w -exec chmod o-w {} \;
```

---

## Search & Grep

### Search String in JavaScript Files

Search for a specific string in all `.js` files within the current directory tree.

```bash
find . -name '*.js' -exec grep -i 'string to search for' {} \; -print
```

**Options:**
- `-i` = case-insensitive search
- Remove `-i` for case-sensitive search
- Replace `*.js` with other extensions as needed (e.g., `*.py`, `*.txt`)

---

### Grep Entries by Date and Time Range

Extract log entries for a specific day within a time range.

```bash
less [FILE] | grep -E '2020.01.16 (09:[0-5][0-9]|10:00)'
```

**Example:** This searches for entries on `2020.01.16` between `09:00` and `10:00`.

**Customize:**
- Change date: `2020.01.16` → your date
- Change time range: `(09:[0-5][0-9]|10:00)` → your range

---

## Text Processing

### Count Lines, Words, and Characters

Count lines, words, and characters in a file.

```bash
wc file.txt
```

**Count only lines:**
```bash
wc -l file.txt
```

---

### Remove Duplicate Lines

Remove duplicate lines from a file while preserving order.

```bash
awk '!seen[$0]++' file.txt
```

**Using sort and uniq:**
```bash
sort file.txt | uniq
```

---

### Extract Specific Columns

Extract specific columns from a file (e.g., columns 1 and 3).

```bash
awk '{print $1, $3}' file.txt
```

**Using cut for delimiter-separated files:**
```bash
cut -d',' -f1,3 file.csv
```

---

### Find and Replace Text in Files

Replace text in a file (in-place).

```bash
sed -i 's/old_text/new_text/g' file.txt
```

**macOS version (requires backup extension):**
```bash
sed -i '.bak' 's/old_text/new_text/g' file.txt
```

---

### Convert File to Lowercase/Uppercase

Convert entire file to lowercase.

```bash
tr '[:upper:]' '[:lower:]' < input.txt > output.txt
```

**Convert to uppercase:**
```bash
tr '[:lower:]' '[:upper:]' < input.txt > output.txt
```

---

### Merge Lines from Multiple Files

Paste lines from multiple files side by side.

```bash
paste file1.txt file2.txt
```

---

### Print Specific Line Number

Print line 42 from a file.

```bash
sed -n '42p' file.txt
```

**Print lines 10-20:**
```bash
sed -n '10,20p' file.txt
```

---

## Sample Files

The sections from here to ripgrep use these files. Save them in an empty folder to follow along. Their outputs come from running the commands on Debian.

**access.log**

```text
2026-12-05T08:12:01 203.0.113.10 GET /index.html 200 5120
2026-12-05T08:12:04 198.51.100.7 GET /api/users 200 812
2026-12-05T08:12:09 203.0.113.10 POST /api/login 401 98
2026-12-05T08:13:15 192.0.2.44 GET /favicon.ico 404 153
2026-12-05T08:14:22 203.0.113.10 POST /api/login 200 640
2026-12-05T08:15:03 198.51.100.7 GET /api/orders 500 87
2026-12-05T09:01:47 192.0.2.44 GET /index.html 200 5120
2026-12-05T09:02:10 198.51.100.7 GET /api/orders 500 87
```

**app.log**

```text
08:12:01 INFO  Server started on port 3000
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
08:13:02 INFO  Retrying in 5 s
08:13:07 INFO  Database connection restored
09:02:10 ERROR Order 1042 failed: timeout
09:02:11 WARN  Queue length 250
```

**sales.csv**

```text
date,region,product,amount
2026-11-01,north,widget,120
2026-11-01,south,widget,80
2026-11-02,north,gadget,200
2026-11-03,south,gadget,150
2026-11-03,north,widget,90
```

---

## grep: find lines

### Find a Word, Any Case, With Line Numbers

```bash
grep -in error app.log
```

```text
3:08:13:02 ERROR Database connection lost
6:09:02:10 ERROR Order 1042 failed: timeout
```

### Count Matching Lines

```bash
grep -c ERROR app.log
```

```text
2
```

### Leave Lines Out

`-v` turns the match around.

```bash
grep -v INFO app.log
```

```text
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
09:02:10 ERROR Order 1042 failed: timeout
09:02:11 WARN  Queue length 250
```

### Several Patterns at Once

```bash
grep -E 'ERROR|WARN' app.log
```

```text
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
09:02:10 ERROR Order 1042 failed: timeout
09:02:11 WARN  Queue length 250
```

### Show the Lines Around a Match

`-B` before, `-A` after, `-C` both.

```bash
grep -B1 -A2 'connection lost' app.log
```

```text
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
08:13:02 INFO  Retrying in 5 s
08:13:07 INFO  Database connection restored
```

### Print Only the Matching Part

```bash
grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' access.log | sort -u
```

```text
192.0.2.44
198.51.100.7
203.0.113.10
```

### Search a Whole Folder

File name and line number, only in log files.

```bash
grep -rn --include='*.log' ERROR .
```

```text
./app.log:3:08:13:02 ERROR Database connection lost
./app.log:6:09:02:10 ERROR Order 1042 failed: timeout
```

### List Only the File Names

```bash
grep -rl widget . | sort
```

```text
./build.py
./sales.csv
```

### Whole Words and Fixed Text

`-F` takes the pattern literally, so dots and brackets need no escaping.

```bash
grep -wF '500' access.log
```

```text
2026-12-05T08:15:03 198.51.100.7 GET /api/orders 500 87
2026-12-05T09:02:10 198.51.100.7 GET /api/orders 500 87
```

---

## awk: work with columns

awk reads a line at a time and splits it into columns: `$1`, `$2` and so on. `$0` is the whole line and `NF` the number of columns.

### Print Chosen Columns

```bash
awk '{print $2, $4, $5}' access.log | head -3
```

```text
203.0.113.10 /index.html 200
198.51.100.7 /api/users 200
203.0.113.10 /api/login 401
```

### Filter by a Column

Requests that failed.

```bash
awk '$5 >= 400' access.log
```

```text
2026-12-05T08:12:09 203.0.113.10 POST /api/login 401 98
2026-12-05T08:13:15 192.0.2.44 GET /favicon.ico 404 153
2026-12-05T08:15:03 198.51.100.7 GET /api/orders 500 87
2026-12-05T09:02:10 198.51.100.7 GET /api/orders 500 87
```

### Sum a Column

```bash
awk '{sum += $6} END {print sum, "bytes"}' access.log
```

```text
12117 bytes
```

### Count by Value

```bash
awk '{count[$5]++} END {for (code in count) print code, count[code]}' access.log | sort
```

```text
200 4
401 1
404 1
500 2
```

### Read CSV and Skip the Header

`-F,` splits at commas. This does not understand commas inside quotes.

```bash
awk -F, 'NR > 1 {total[$2] += $4} END {for (r in total) print r, total[r]}' sales.csv | sort
```

```text
north 410
south 230
```

### Average, Smallest and Largest

```bash
awk -F, 'NR == 2 {min = max = $4} NR > 1 {s += $4; n++; if ($4 < min) min = $4; if ($4 > max) max = $4} END {printf "avg %.1f min %d max %d\n", s / n, min, max}' sales.csv
```

```text
avg 128.0 min 80 max 200
```

### Lines Between Two Times

```bash
awk '$1 >= "08:13" && $1 < "09:00"' app.log
```

```text
08:13:02 ERROR Database connection lost
08:13:02 INFO  Retrying in 5 s
08:13:07 INFO  Database connection restored
```

### Pass in a Shell Variable

```bash
limit=100
awk -F, -v min="$limit" 'NR > 1 && $4 > min {print $3, $4}' sales.csv
```

```text
widget 120
gadget 200
gadget 150
```

---

## tee: see and save at the same time

### Show Output and Write It to a File

```bash
grep ERROR app.log | tee errors.txt
```

```text
08:13:02 ERROR Database connection lost
09:02:10 ERROR Order 1042 failed: timeout
```

### Add to the End Instead of Overwriting

```bash
grep WARN app.log | tee -a errors.txt > /dev/null
wc -l < errors.txt
```

```text
4
```

### Save a Step in the Middle of a Pipeline

```bash
awk '{print $2}' access.log | tee ips.txt | sort -u | wc -l
wc -l < ips.txt
```

```text
3
8
```

### Feed Two Commands at Once

Bash and zsh. The order of the output may vary.

```bash
tee >(grep -c ERROR > error-count.txt) < app.log | grep -c WARN
sleep 1; cat error-count.txt
```

```text
2
2
```

---

## sed: change text on the way

### Replace Text

Prints the result and leaves the file as it was.

```bash
sed 's/ERROR/FAILURE/' app.log | grep FAILURE
```

```text
08:13:02 FAILURE Database connection lost
09:02:10 FAILURE Order 1042 failed: timeout
```

### Print a Range of Lines

```bash
sed -n '2,3p' app.log
```

```text
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
```

### Delete Matching Lines

```bash
sed '/INFO/d' app.log
```

```text
08:12:30 WARN  Slow query: 1840 ms
08:13:02 ERROR Database connection lost
09:02:10 ERROR Order 1042 failed: timeout
09:02:11 WARN  Queue length 250
```

### Pick Out a Part With a Group

```bash
sed -nE 's/.*Order ([0-9]+) failed: (.*)/\1 \2/p' app.log
```

```text
1042 timeout
```

---

## sort, uniq, cut and friends

### Most Frequent Values

The classic: pick a column, sort, count, sort by count.

```bash
awk '{print $2}' access.log | sort | uniq -c | sort -rn
```

```text
      3 203.0.113.10
      3 198.51.100.7
      2 192.0.2.44
```

### Cut Columns by Delimiter

```bash
cut -d, -f2,4 sales.csv | head -3
```

```text
region,amount
north,120
south,80
```

### Sort CSV by a Number Column

```bash
tail -n +2 sales.csv | sort -t, -k4 -rn | head -3
```

```text
2026-11-02,north,gadget,200
2026-11-03,south,gadget,150
2026-11-01,north,widget,120
```

### Change Characters

```bash
head -1 sales.csv | tr ',' '\n' | tr '[:lower:]' '[:upper:]'
```

```text
DATE
REGION
PRODUCT
AMOUNT
```

---

## find and xargs: act on many files

### Search Inside Files Found by Name

`-print0` and `-0` keep file names with spaces whole.

```bash
find . -name '*.log' -print0 | xargs -0 grep -c ERROR | sort
```

```text
./access.log:0
./app.log:2
```

### One Command per File

```bash
find . -name '*.log' | sort | xargs -I{} sh -c 'echo "{}: $(wc -l < "{}") lines"'
```

```text
./access.log: 8 lines
./app.log: 7 lines
```

### Run in Parallel

Four at a time.

```bash
find . -name '*.log' -print0 | xargs -0 -n 1 -P 4 gzip -k
ls *.gz | sort
```

```text
access.log.gz
app.log.gz
```

### Search Compressed Files Without Unpacking

```bash
zgrep -c ERROR app.log.gz
```

```text
2
```

---

## Combinations worth keeping

### Failed Requests per Address

```bash
awk '$5 >= 400 {print $2}' access.log | sort | uniq -c | sort -rn
```

```text
      2 198.51.100.7
      1 203.0.113.10
      1 192.0.2.44
```

### Slowest Queries Mentioned in a Log

```bash
grep -oE '[0-9]+ ms' app.log | sort -rn | head -3
```

```text
1840 ms
```

### Errors per Hour

```bash
awk '$2 == "ERROR" {print substr($1, 1, 2) ":00"}' app.log | uniq -c
```

```text
      1 08:00
      1 09:00
```

---

## Live logs

These keep running until you press `Ctrl+C`.

### Follow a Log and Show Only Errors

```bash
tail -F app.log | grep --line-buffered ERROR
```

### Follow, Filter and Save

`--line-buffered` makes the matches appear at once instead of in large blocks.

```bash
tail -F app.log | grep --line-buffered -E 'ERROR|WARN' | tee -a problems.log
```

### Write to a File That Needs Root

`sudo echo ... > file` fails, because the redirect is done by your own shell. Let `tee` do the writing.

```bash
echo '127.0.0.1 myapp.local' | sudo tee -a /etc/hosts
```

---

## jq: work with JSON

Install with `sudo apt install jq` or `brew install jq`. These outputs were produced with jq 1.7 on macOS.

**users.json**

```json
[{"name": "Ada", "role": "admin", "logins": 42}, {"name": "Linus", "role": "dev", "logins": 17}, {"name": "Grace", "role": "dev", "logins": 64}]
```

### Print One Field

```bash
jq -r '.[].name' users.json
```

```text
Ada
Linus
Grace
```

### Filter

```bash
jq -r '.[] | select(.role == "dev") | .name' users.json
```

```text
Linus
Grace
```

### Sum a Field

```bash
jq '[.[].logins] | add' users.json
```

```text
123
```

### JSON to CSV

```bash
jq -r '.[] | [.name, .role, .logins] | @csv' users.json
```

```text
"Ada","admin",42
"Linus","dev",17
"Grace","dev",64
```

---

## ripgrep: a faster search

`rg` searches folders by default, skips what `.gitignore` lists and is fast on large trees. Install with `sudo apt install ripgrep` or `brew install ripgrep`.

```bash
rg ERROR                  # search the current folder
rg -i "connection lost"   # any case
rg -t js useState         # only JavaScript files
rg -g '*.log' -c ERROR    # count per log file
rg -l TODO                # only file names
rg --hidden --no-ignore secret  # also hidden and ignored files
```

---

## System Monitoring

### Check Running Processes on Specific Port

Check which processes are using a specific port (example: FTP port 21).

```bash
lsof -ni:21
```

**Replace `21` with any port number:**
- `80` for HTTP
- `443` for HTTPS
- `3306` for MySQL
- `5432` for PostgreSQL

---

### Display Active Service Port

Show active (LISTEN) ports for a specific service (example: Apache). Linux.

```bash
sudo netstat -tulpen | grep -i httpd

# Newer systems without netstat
sudo ss -tulpn | grep -i httpd
```

**Options:**
- `-t` = TCP connections
- `-u` = UDP connections
- `-l` = listening sockets
- `-p` = show PID/program name
- `-e` = extended information
- `-n` = numeric addresses

---

### Find Application by PID

Show the program behind a process ID (example: 1413).

```bash
ps -p 1413 -o pid,ppid,user,etime,command
```

**Find process IDs by name:**
```bash
ps aux | grep -i "[h]ttpd"
```

---

### Monitor Memory Usage

Display memory usage in real-time.

```bash
# Linux
watch -n 1 free -m

# macOS
vm_stat 1
```

---

### Top Processes by CPU Usage

Display top processes sorted by CPU usage.

```bash
# Linux
ps aux --sort=-%cpu | head -10

# macOS
ps aux -r | head -10
```

---

### Top Processes by Memory Usage

Display top processes sorted by memory usage.

```bash
# Linux
ps aux --sort=-%mem | head -10

# macOS
ps aux -m | head -10
```

---

### Monitor System Resources with htop

Interactive process viewer (if installed).

```bash
htop
```

**Install htop:**
```bash
# Ubuntu/Debian
sudo apt install htop

# macOS
brew install htop
```

---

## System Information

### Check OS Version

Display operating system information.

```bash
# Linux
cat /etc/os-release

# macOS
sw_vers

# Universal
uname -a
```

---

### Check CPU Information

Display CPU details.

```bash
# Linux
lscpu

# macOS
sysctl -n machdep.cpu.brand_string

# Alternative
cat /proc/cpuinfo
```

---

### Check System Uptime

Display how long the system has been running.

```bash
uptime
```

---

### Check Kernel Version

Display kernel version.

```bash
uname -r
```

---

### List Hardware Information

Display detailed hardware information (Linux).

```bash
lshw -short
```

---

### Check Memory Information

Display detailed memory information.

```bash
# Linux
cat /proc/meminfo

# macOS
vm_stat
```

---

## Network & Processes

### Find All Ports Used by a Process

List all ports being used by a specific process (by PID).

```bash
netstat -A inet -n -p | grep 1413
```

**Replace `1413` with your process ID.**

---

### Check Network Connectivity

Test network connectivity to a host.

```bash
ping -c 4 google.com
```

**Parameters:**
- `-c 4` = send 4 packets (omit for continuous ping)

---

### Trace Network Route

Display the route packets take to reach a host.

```bash
traceroute google.com
```

---

### Check Open Network Connections

Display all open network connections.

```bash
netstat -an
```

---

### Download File from URL

Download a file using curl or wget.

```bash
# Using curl
curl -O https://example.com/file.zip

# Using wget
wget https://example.com/file.zip
```

---

### Check Public IP Address

Display your public IP address.

```bash
curl ifconfig.me
```

**Alternatives:**
```bash
curl ipinfo.io/ip
curl icanhazip.com
```

---

### Test Port Connectivity

Test if a specific port is open on a remote host.

```bash
nc -zv example.com 80
```

**Using telnet:**
```bash
telnet example.com 80
```

---

### Display Network Interface Information

Show network interface configuration.

```bash
# Linux
ip addr show

# macOS/BSD
ifconfig
```

---

## Archive & Compression

### Create tar.gz Archive

Create a compressed archive of a directory.

```bash
tar -czf archive.tar.gz /path/to/directory
```

**Options:**
- `-c` = create archive
- `-z` = compress with gzip
- `-f` = specify filename

---

### Extract tar.gz Archive

Extract a compressed archive.

```bash
tar -xzf archive.tar.gz
```

**Extract to specific directory:**
```bash
tar -xzf archive.tar.gz -C /path/to/destination
```

---

### Create zip Archive

Create a zip archive.

```bash
zip -r archive.zip /path/to/directory
```

---

### Extract zip Archive

Extract a zip archive.

```bash
unzip archive.zip
```

**Extract to specific directory:**
```bash
unzip archive.zip -d /path/to/destination
```

---

### List Archive Contents

List contents without extracting.

```bash
# tar.gz
tar -tzf archive.tar.gz

# zip
unzip -l archive.zip
```

---

### Compress Single File with gzip

Compress a single file.

```bash
gzip file.txt
```

**Decompress:**
```bash
gunzip file.txt.gz
```

---

### Create tar.bz2 Archive

Create a bzip2 compressed archive (better compression than gzip).

```bash
tar -cjf archive.tar.bz2 /path/to/directory
```

**Extract:**
```bash
tar -xjf archive.tar.bz2
```

---

## User Management

### List Currently Logged In Users

Get a unique list of all usernames currently logged into the system.

```bash
who | cut -d' ' -f1 | sort | uniq
```

**Breakdown:**
- `who` = show logged-in users
- `cut -d' ' -f1` = extract first field (username)
- `sort` = alphabetically sort
- `uniq` = remove duplicates

---

### Switch User

Switch to another user account.

```bash
su - username
```

---

### Add New User

Create a new user account (requires root/sudo).

```bash
# Linux
sudo useradd -m -s /bin/bash username

# macOS, asks for the new password
sudo sysadminctl -addUser username -password -
```

---

### Change User Password

Change password for a user.

```bash
# Change your own password
passwd

# Change another user's password (requires sudo)
sudo passwd username
```

---

### List All Users

List all users on the system.

```bash
# Linux
cat /etc/passwd | cut -d: -f1

# macOS
dscl . list /Users
```

---

### Check User Groups

Display groups a user belongs to.

```bash
groups username
```

---

### Last Login Information

Display last login information for users.

```bash
last
```

---

## Git Operations

### View Commit History

Display commit history with one line per commit.

```bash
git log --oneline --graph --all
```

---

### Undo Last Commit (Keep Changes)

Undo the last commit but keep the changes staged.

```bash
git reset --soft HEAD~1
```

---

### Discard All Local Changes

Discard all local changes and reset to last commit.

```bash
git reset --hard HEAD
```

---

### Delete Local Branches Not on Remote

Clean up local branches that have been deleted on remote.

```bash
git fetch --prune
git for-each-ref --format='%(refname:short) %(upstream:track)' refs/heads \
  | awk '$2 == "[gone]" {print $1}' | xargs git branch -D
```

---

### View File Changes in Last Commit

Show what changed in the last commit.

```bash
git show HEAD
```

---

### Search Commit Messages

Search for commits containing specific text.

```bash
git log --all --grep="search term"
```

---

### Show File History

Display all commits that modified a specific file.

```bash
git log --follow -- path/to/file
```

---

### Create and Switch to New Branch

Create a new branch and switch to it.

```bash
git checkout -b new-branch-name
```

---

### Stash Changes

Temporarily save uncommitted changes.

```bash
# Stash changes
git stash

# List stashes
git stash list

# Apply most recent stash
git stash pop
```

---

### View Differences

Show unstaged changes.

```bash
git diff
```

**Show staged changes:**
```bash
git diff --staged
```

---

### Remove Untracked Files

Remove untracked files and directories.

```bash
# Dry run (see what would be deleted)
git clean -n

# Actually delete
git clean -fd
```

---

## Contributing

Feel free to submit pull requests with additional useful scripts! Please follow the existing format:
- Clear description
- Working code example
- Usage instructions
- Any relevant notes or warnings

---

## License

GNU General Public License version 3, see [LICENSE](LICENSE). Provided without any warranty.

---

## Disclaimer

⚠️ **Always test scripts in a safe environment before running them on production systems.**

Some commands (especially those involving `find /`, `rm`, or file modifications) can have significant system impact. Always:
- Have backups
- Understand what the command does
- Test in a non-production environment first
- Use appropriate permissions
