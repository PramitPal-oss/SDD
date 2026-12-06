# Sample employees — who is who

Source: `employee-import-sample.xlsx` (32 people), as loaded by the Super Administrator import. Sign in by name on the portal (no password).

**Role key** — *Manager*: has people reporting to them. *HR*: looks after a department and location. *HRVP*: HR Vice President. *Bench*: no reporting manager (not on a project).

## Heads (CEO, CTO, Head of Operations, Head of HR)

| Code | Name | Department | Location | Reports to | Assigned HR |
|---|---|---|---|---|---|
| E001 | Rohan Bhattacharya | CEO Office | Bengaluru | — | E013 Divya |
| E002 | Tanvi Kulkarni | CEO Office | Bengaluru | E001 Rohan | E013 Divya |
| E003 | Imran Qureshi | CEO Office | Bengaluru | E001 Rohan | E013 Divya |
| E004 | Leela Menon | CEO Office | Bengaluru | E001 Rohan | E013 Divya |

## HR Vice President

| Code | Name | Department | Location | Reports to | Assigned HR |
|---|---|---|---|---|---|
| E010 | Sanjana Ghosh | Human Resources | Bengaluru | E004 Leela | — |

## HR users (assigned HR for a department and location)

| Code | Name | Department | Location | Reports to | Assigned HR |
|---|---|---|---|---|---|
| E011 | Ankita Dutta | Human Resources | Bengaluru | E010 Sanjana | E010 Sanjana |
| E012 | Nikhil Rao | Human Resources | Pune | E010 Sanjana | E010 Sanjana |
| E013 | Divya Menon | Human Resources | Kolkata | E010 Sanjana | E010 Sanjana |

## Managers

| Code | Name | Department | Location | Reports to | Assigned HR |
|---|---|---|---|---|---|
| E010 | Sanjana Ghosh | Human Resources | Bengaluru | E004 Leela | — |
| E020 | Aditya Saha | Data Labs | Bengaluru | E002 Tanvi | E011 Ankita |
| E030 | Kavita Rao | Emerge | Bengaluru | E002 Tanvi | E011 Ankita |
| E040 | Suresh Patil | Insurance | Pune | E003 Imran | E012 Nikhil |
| E050 | Nandini Rao | BFS | Pune | E003 Imran | E012 Nikhil |
| E060 | Debashish Roy | Retail & Diverse | Kolkata | E003 Imran | E013 Divya |
| E070 | Anjali Bose | Lifescience | Kolkata | E003 Imran | E013 Divya |

## On the Bench (no manager, apply straight to HR)

| Code | Name | Department | Location | Reports to | Assigned HR |
|---|---|---|---|---|---|
| E080 | Neha Kapoor | Emerge | Bengaluru | — | E011 Ankita |
| E081 | Arjun Das | Data Labs | Bengaluru | — | E011 Ankita |

## Everyone

| Code | Name | Role(s) | Department | Location | Reports to | Assigned HR | Status | Years |
|---|---|---|---|---|---|---|---|---|
| E001 | Rohan Bhattacharya | CEO, MANAGER | CEO Office | Bengaluru | — | E013 Divya | active | 25 |
| E002 | Tanvi Kulkarni | CTO, MANAGER | CEO Office | Bengaluru | E001 Rohan | E013 Divya | active | 22 |
| E003 | Imran Qureshi | HEAD_OPS, MANAGER | CEO Office | Bengaluru | E001 Rohan | E013 Divya | active | 21 |
| E004 | Leela Menon | HEAD_HR, MANAGER | CEO Office | Bengaluru | E001 Rohan | E013 Divya | active | 23 |
| E010 | Sanjana Ghosh | MANAGER, HRVP | Human Resources | Bengaluru | E004 Leela | — | active | 18 |
| E011 | Ankita Dutta | HR | Human Resources | Bengaluru | E010 Sanjana | E010 Sanjana | active | 9 |
| E012 | Nikhil Rao | HR | Human Resources | Pune | E010 Sanjana | E010 Sanjana | active | 8 |
| E013 | Divya Menon | HR | Human Resources | Kolkata | E010 Sanjana | E010 Sanjana | active | 7 |
| E020 | Aditya Saha | MANAGER | Data Labs | Bengaluru | E002 Tanvi | E011 Ankita | active | 14 |
| E021 | Pramit Pal | Employee | Data Labs | Bengaluru | E020 Aditya | E011 Ankita | active | 5 |
| E022 | Ritika Sen | Employee | Data Labs | Bengaluru | E020 Aditya | E011 Ankita | active | 4 |
| E023 | Karan Malhotra | Employee | Data Labs | Bengaluru | E020 Aditya | E011 Ankita | active | 6 |
| E024 | Sneha Iyer | Employee | Data Labs | Bengaluru | E020 Aditya | E011 Ankita | active | 2 |
| E025 | Vikram Joshi | Employee | Data Labs | Bengaluru | E020 Aditya | E011 Ankita | serving notice | 7 |
| E030 | Kavita Rao | MANAGER | Emerge | Bengaluru | E002 Tanvi | E011 Ankita | active | 13 |
| E031 | Manish Gupta | Employee | Emerge | Bengaluru | E030 Kavita | E011 Ankita | active | 3 |
| E032 | Farah Khan | Employee | Emerge | Bengaluru | E030 Kavita | E011 Ankita | active | 4 |
| E033 | Rahul Verma | Employee | Emerge | Bengaluru | E030 Kavita | E011 Ankita | active | 8 |
| E040 | Suresh Patil | MANAGER | Insurance | Pune | E003 Imran | E012 Nikhil | active | 15 |
| E041 | Pooja Deshmukh | Employee | Insurance | Pune | E040 Suresh | E012 Nikhil | active | 5 |
| E042 | Amit Kulkarni | Employee | Insurance | Pune | E040 Suresh | E012 Nikhil | active | 4 |
| E050 | Nandini Rao | MANAGER | BFS | Pune | E003 Imran | E012 Nikhil | active | 16 |
| E051 | Gaurav Singh | Employee | BFS | Pune | E050 Nandini | E012 Nikhil | active | 6 |
| E052 | Isha Bansal | Employee | BFS | Pune | E050 Nandini | E012 Nikhil | active | 3 |
| E060 | Debashish Roy | MANAGER | Retail & Diverse | Kolkata | E003 Imran | E013 Divya | active | 14 |
| E061 | Moumita Das | Employee | Retail & Diverse | Kolkata | E060 Debashish | E013 Divya | active | 4 |
| E062 | Soham Chatterjee | Employee | Retail & Diverse | Kolkata | E060 Debashish | E013 Divya | active | 2 |
| E070 | Anjali Bose | MANAGER | Lifescience | Kolkata | E003 Imran | E013 Divya | active | 13 |
| E071 | Rajat Mukherjee | Employee | Lifescience | Kolkata | E070 Anjali | E013 Divya | active | 5 |
| E072 | Tanya Ghosh | Employee | Lifescience | Kolkata | E070 Anjali | E013 Divya | active | 3 |
| E080 | Neha Kapoor | EmployeeBench | Emerge | Bengaluru | — | E011 Ankita | active | 6 |
| E081 | Arjun Das | EmployeeBench | Data Labs | Bengaluru | — | E011 Ankita | active | 5 |

**Also present:** Priya Nair (E900), Super Administrator, in IT. She imports the data and is kept when the demo is reset.
