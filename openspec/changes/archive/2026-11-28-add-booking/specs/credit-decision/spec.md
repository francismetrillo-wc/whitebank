## MODIFIED Requirements

### Requirement: Only loan officers see and run decisions
Reading an application's decision records, replaying one and running a
decision again SHALL be allowed to loan officers only in this release. The
system SHALL refuse every other role and any caller without a session, and
a refused request SHALL change nothing. An approver or a loan operations
user who may open an application SHALL be shown its latest decision as part
of it.

#### Scenario: Other roles are refused
- **GIVEN** Joel Reyes's referred application and its decision record
- **WHEN** Rina Aquino (approver), Ben Castro (approver), Marco Bautista (loan operations) and Ella Reyes (loan operations supervisor) each read its records, replay the record, and run the decision again
- **THEN** every request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: An approver sees the latest decision with the application
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan
- **WHEN** Rina Aquino opens the application, and then reads its decision records and replays its record
- **THEN** the application carries its decision: outcome `REFER`, score 612, grade C, the reasons and every rule's result
- **AND** reading the records and the replay are each refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: Loan operations see the latest decision with an approved application
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Marco Bautista opens the application, and then reads its decision records and replays its record
- **THEN** the application carries its decision: outcome `APPROVE`, score 742 and grade A
- **AND** reading the records and the replay are each refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A caller without a session is refused
- **GIVEN** no session
- **WHEN** an application's decision records are read, a decision record is replayed, and a decision is run again
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`
