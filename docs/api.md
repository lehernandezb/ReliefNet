# ReliefNet API

Base URL (dev): `http://localhost:3000/api` — the React dev server proxies `/api` there.

All routes except `/auth/*` need `Authorization: Bearer <token>`.
Errors always look like `{ "error": "message" }`.

## Auth
| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| POST | `/auth/login` | public | `{ username, password }` | `{ token, user }` |
| POST | `/auth/register` | public | `{ firstName, lastName, email?, phone?, username, password }` | `{ token, user }` (new Client) |
| GET | `/auth/me` | any | — | `{ user }` |

`user` = `{ userId, personId, username, name, role }`, role is `Admin` \| `Dispatcher` \| `Client`.

## Emergencies
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/emergencies` | any | Non-resolved, ordered by priority. `?all=true` includes resolved. Includes `Open_Requests`, `Assignments` counts |
| GET | `/emergencies/:id` | any | Emergency + `zones[]`, `updates[]` (newest first), `assignments[]` |
| POST | `/emergencies` | Admin, Dispatcher | `{ name, type, priority?, location?, latitude?, longitude? }` |
| POST | `/emergencies/:id/updates` | Dispatcher | `{ newStatus, notes? }` — if newStatus is Active/Contained/Resolved, the emergency's status changes too |
| POST | `/emergencies/:id/zones` | Admin, Dispatcher | `{ name, status?, estPopulation? }` — `Zone_No` is the next number for that emergency. Status defaults to Advisory. Mandatory also posts a status update |
| PATCH | `/emergencies/:id/zones/:zoneNo` | Admin, Dispatcher | `{ status?, name?, estPopulation? }` — status is Advisory \| Mandatory \| Cleared. Changing to Mandatory posts a status update |

## Help requests
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/help-requests` | any | Clients get only their own. `?status=Open` filter |
| POST | `/help-requests` | Client | `{ emergencyId, type, location?, description? }` |
| PATCH | `/help-requests/:id/status` | Dispatcher, Admin | `{ status }` — Open \| In Progress \| Resolved \| Cancelled |

## Dispatch
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/dispatch` | Dispatcher, Admin | `?emergencyId=` filter |
| GET | `/dispatch/recommend/:emergencyId` | Dispatcher, Admin | Top 3 available teams by distance, with `Distance_Km`, `ETA_Min` |
| POST | `/dispatch` | Dispatcher | `{ emergencyId, teamId, priority?, eta?, isSysRecommended?, resourceIds?: [] }` — team becomes Deployed. 409 if team busy |
| PATCH | `/dispatch/:id/status` | Dispatcher | `{ status }` — Completed/Cancelled frees the team |

## Admin data
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/agencies` | Admin, Dispatcher | With responder / team / resource counts |
| POST | `/agencies` | Admin | `{ name, type?, contact? }` — creates Resource_Owner too |
| GET | `/responders` | Admin, Dispatcher | Person name, certification, `Rank_Title`, agency name, `Teams` (comma-separated, from Team_Member) |
| POST | `/responders` | Admin | `{ firstName, lastName, phone?, email?, certification?, rankTitle?, agencyId }` — inserts Person then Responder in one transaction. 400 if agencyId doesn't exist (nothing is saved) |
| POST | `/teams` | Admin | `{ teamName, specialty?, agencyId, location?, latitude?, longitude?, size? }` — starts Available with no leader |
| PATCH | `/teams/:id` | Admin, Dispatcher | `{ teamName?, specialty?, status?, location?, latitude?, longitude?, size? }` — status is Available \| Off Duty only (Deployed is set by dispatch). 409 if the team has an active assignment |
| GET | `/teams/:id/members` | Admin, Dispatcher | Responders on the team (name, rank, certification, `Is_Leader`) |
| POST | `/teams/:id/members` | Admin | `{ personId }` — 409 if already a member or from a different agency than the team |
| DELETE | `/teams/:id/members/:personId` | Admin | 409 "Assign a new leader first" if they lead this team |
| PATCH | `/teams/:id/leader` | Admin | `{ personId }` — adds them as a member if needed, then sets the leader (one transaction). 409 if they already lead another team or are from a different agency |
| GET | `/resources` | Admin, Dispatcher | Vehicle/Equipment details, owner, `In_Use`. `?available=true` |
| GET | `/resource-owners` | Admin | Every resource owner (Agency or Volunteer) in one list: `Owner_ID`, `Owner_Name`, `Owner_Type` (`Agency` \| `Volunteer`). Feeds the Owner dropdown on the Add resource form |
| POST | `/resources` | Admin | `{ name, ownerId, location?, kind: 'Vehicle'\|'Equipment', vehicle?: { plateNumber, vehicleType, seats, fuelLevel }, equipment?: { equipmentType, quantity, isMedical } }` — inserts Resource plus one subtype row in one transaction. Only the object matching `kind` is used. Fuel level outside 0–100 (CHECK) or a duplicate plate number (UNIQUE) is rejected and nothing is saved |
| GET | `/facilities` | any | Shelter/Hospital details, `Spaces_Left` |
| POST | `/facilities` | Admin | `{ name, maxCapacity, kind: 'Shelter'\|'Hospital', address?, currentOccupancy?, staffNumber?, emergencyId?, zoneNo?, shelter?: { isAccessible, hasFood, petFriendly }, hospital?: { erWaitTime, bedsAvailable } }` — inserts Facility plus one subtype row in one transaction, returns `{ Facility_ID }`. `emergencyId` and `zoneNo` must both be set or both omitted (400), and must match an existing zone. `currentOccupancy` above `maxCapacity` is rejected by the CHECK and nothing is saved. A trigger blocks a facility from being both a Shelter and a Hospital ("Facility is already a Shelter (disjoint)") |
| PATCH | `/facilities/:id/hospital` | Admin, Dispatcher | `{ erWaitTime?, bedsAvailable? }` — only sent fields change. 400 if neither is sent, 404 if the facility isn't a hospital |
| PATCH | `/facilities/:id/occupancy` | Admin, Dispatcher | `{ delta }` — rejected if it would exceed capacity |

## Volunteers
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/volunteers` | Dispatcher, Admin | Name, availability, vehicle, skills, `Emergencies` (comma-separated names), `Resources` owned |
| POST | `/volunteers` | Dispatcher, Admin | `{ firstName, lastName, phone?, email?, skills?, hasVehicle?, availability? }` — creates Person, Resource_Owner and Volunteer in one transaction |
| PATCH | `/volunteers/:personId` | Dispatcher, Admin | `{ availability?, skills?, hasVehicle?, evacStatus? }` — only sent fields change |
| POST | `/volunteers/:personId/emergencies` | Dispatcher, Admin | `{ emergencyId }` — 409 if already assigned |
| DELETE | `/volunteers/:personId/emergencies/:emergencyId` | Dispatcher, Admin | Unassign |

| PATCH | `/agencies/:id` | Admin | `{ name?, type?, contact? }` — only sent fields change. 400 if nothing is sent or name is empty, 404 if the agency doesn't exist |
| DELETE | `/agencies/:id` | Admin | Deletes the Agency and its Resource_Owner row in one transaction. 409 with the reason if the agency still has teams or resources (e.g. "Agency still has 2 teams. Reassign or delete them first."). Responders and admins are set to NULL |

## Still to build (TODO)
- Victims: CRUD + pages
