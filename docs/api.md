# API Endpoints

The React interface communicates with the database using the REST API built using Node.js and Express. Every endpoint is under `/api` and sends/receives JSON. Every request must include a token for authorization. The server checks the permissions for the user before returning the query.

## Authentication

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| POST | `/auth/login` | Public | Checks the username and password and then returns a token for login |
| POST | `/auth/register` | Public | Creates a Person, System_User and Client in one transaction. New accounts are always clients |
| GET | `/auth/me` | Any | Returns the logged-in user |

## Emergencies, Status Updates, and Evacuation Zones

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/emergencies` | Any | Lists active emergencies, most urgent first, with open request and assignment counts. `?all=true` includes ones that have been resolved |
| GET | `/emergencies/:id` | Any | One emergency with its evacuation zones, status timeline and dispatch assignments |
| POST | `/emergencies` | Admin, Dispatcher | Creates an emergency |
| PATCH | `/emergencies/:id` | Admin, Dispatcher | Edits an emergency’s details |
| POST | `/emergencies/:id/updates` | Dispatcher | Posts a status update numbered per emergency |
| POST | `/emergencies/:id/zones` | Admin, Dispatcher | Adds an evacuation zone numbered per emergency |
| PATCH | `/emergencies/:id/zones/:zoneNo` | Admin, Dispatcher | Edit a zone’s details |

## Help Requests

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/help-requests` | Any | Lists help requests. Clients only receive their own |
| POST | `/help-requests` | Client | Submits a help request for an emergency |
| PATCH | `/help-requests/:id/status` | Admin, Dispatcher | Changes the status |

## Dispatch

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/dispatch` | Admin, Dispatcher | Lists dispatch assignments |
| GET | `/dispatch/recommend/:emergencyId` | Admin, Dispatcher | The three closest available teams with distance in kilometres and estimated travel time in minutes |
| POST | `/dispatch` | Dispatcher | Creates an assignment, attaches resources and marks the team deployed in one transaction |
| PATCH | `/dispatch/:id/status` | Dispatcher | Changes the status for the assignment |

## Resources

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/resources` | Admin, Dispatcher | Lists the vehicles and equipment with their owner and whether they are in use or not |
| POST | `/resources` | Admin | Creates a Resource plus a Vehicle or Equipment row in one transaction (disjoint specialization) |
| GET | `/resource-owners` | Admin | Lists every resource owner and whether it is an agency or a volunteer (union type) |

## Agencies, Responders, and Response Teams

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/agencies` | Admin, Dispatcher | Lists agencies with their responder, team and resource counts |
| POST | `/agencies` | Admin | Creates a Resource_Owner and the Agency in one transaction (union type) |
| PATCH | `/agencies/:id` | Admin | Edits an agency |
| DELETE | `/agencies/:id` | Admin | Deletes the agency and its resource owner |
| GET | `/responders` | Admin, Dispatcher | Lists responders with their agency and teams |
| POST | `/responders` | Admin | Creates a Person and Responder in one transaction |
| GET | `/teams` | Admin, Dispatcher | Lists teams with their agency, leader and member count |
| POST | `/teams` | Admin | Creates a team. It starts available with no leader |
| PATCH | `/teams/:id` | Admin, Dispatcher | Edits a team |
| GET | `/teams/:id/members` | Admin, Dispatcher | Lists a team’s members and marks the leader |
| POST | `/teams/:id/members` | Admin | Adds a responder to a team |
| DELETE | `/teams/:id/members/:personId` | Admin | Removes a member |
| PATCH | `/teams/:id/leader` | Admin | Makes a responder the leader, adding them as a member first |

## Volunteers

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/volunteers` | Admin, Dispatcher | Lists volunteers with their attributes, emergencies and resources they own |
| POST | `/volunteers` | Admin, Dispatcher | Creates a person, Resource_Owner and Volunteer in one transaction |
| PATCH | `/volunteers/:personId` | Admin, Dispatcher | Updates availability, skills, vehicle or evacuation status |
| POST | `/volunteers/:personId/emergencies` | Admin, Dispatcher | Assigns a volunteer to an emergency |
| DELETE | `/volunteers/:personId/emergencies/:emergencyId` | Admin, Dispatcher | Removes a volunteer from an emergency |

## Facilities

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/facilities` | Any | Lists shelters and hospitals |
| POST | `/facilities` | Admin | Creates a Facility plus a Shelter or a Hospital row in one transaction |
| PATCH | `/facilities/:id/hospital` | Admin, Dispatcher | Updates a hospital’s ER wait time and available beds |
| PATCH | `/facilities/:id/occupancy` | Admin, Dispatcher | Changes occupancy by a given amount |

## Victims

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/victims` | Admin, Dispatcher | Lists victims with their emergency, zone and facility; the ones missing are at the top |
| POST | `/victims` | Admin, Dispatcher | Creates a Person and Victim in one transaction |
| POST | `/victims/:personId` | Admin, Dispatcher | Makes an existing person a victim too (overlapping specialization) |
| PATCH | `/victims/:personId` | Admin, Dispatcher | Updates status, last known location, emergency and zone |
| POST | `/victims/:personId/admit` | Admin, Dispatcher | Admits or moves a victim to a facility in one transaction |
| POST | `/victims/:personId/discharge` | Admin, Dispatcher | Discharges a victim and frees up their space in one transaction |

## Medical Information

| Method | Endpoint | Who | What it does |
|---|---|---|---|
| GET | `/people/:personId/medical` | Admin, Dispatcher | Lists a person’s medical records with the newest at the top |
| POST | `/people/:personId/medical` | Admin, Dispatcher | Adds a record numbered per person |
| DELETE | `/people/:personId/medical/:infoNumber` | Admin | Deletes a medical record |
