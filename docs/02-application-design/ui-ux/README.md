# ParqNest · Figma handoff
## Driver update
[Interactive driver prototype](driver-prototype/ParqNest.html) · [49-screen index and Figma import](driver-prototype/README.md) · [Entry preview](driver-prototype/Entry-preview.png) · [Risk review](../Product-risks.md)

The latest prototype uses six SMS boxes and a four-digit staff entry PIN. The older online mockups below still show the previous gate PIN format. For the current behavior use the local preview.


[Editable Figma file](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC) · 41 screens · 162 click destinations
Open a frame and use Present to explore its actions. All examples use scripted data. The map is illustrative. The time, 15% rate, example PIN, people and balances are fixtures.
 | Journey | Start in Figma | Prototype |
|---|---|---|
| Search to receipt | [Edit D1](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-379) | [Play](https://www.figma.com/proto/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-379&page-id=0-1&starting-point-node-id=5-379) |
| Sign in | [Edit L1](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-313) | [Play](https://www.figma.com/proto/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-313&page-id=0-1&starting-point-node-id=7-313) |
| Arrival or refund | [Edit D5](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-629) | [Play](https://www.figma.com/proto/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-629&page-id=0-1&starting-point-node-id=5-629) |
| Host and gate | [Edit H1](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-98) | [Play](https://www.figma.com/proto/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-98&page-id=0-1&starting-point-node-id=8-98) |
| Operations | [Edit O1](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-130) | [Play](https://www.figma.com/proto/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-130&page-id=0-1&starting-point-node-id=9-130) |

## Review notes
The O1 sample label “Booking success” refers to search coverage. Use qualified searches with at least one compatible result divided by all qualified searches. The SRS target is 70%. Implementation should use “Search coverage”. The illustrative map has a partially hidden street label at the sheet edge. The calendar and dashboard are fixture snapshots. Navigation resets the example.

## Screen index
| Frame | Destinations |
|---|---|
| [D1  /  Find parking](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-379) | A1, S1, E1, D2 |
| [D2  /  Space details](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-478) | D1, A1, S1, D3 |
| [D3  /  Review and pay](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-571) | D2, A1, C1, D4 |
| [D4  /  Payment pending](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-606) | A1, E2, D5 |
| [D5  /  Entry pass](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-629) | A1, N1, E2, C3, D6 |
| [D6  /  Parked](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-660) | A1, X1, E2, D7 |
| [D7  /  Receipt](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=5-691) | A1, R1, E2, D1 |
| [S1  /  Nearby spaces](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-44) | D1, D2, E1 |
| [E1  /  That bay just went](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-92) | S1, D2 |
| [A1  /  Hi, Mohan](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-111) | D1, D4, V1, H1, E2, L1 |
| [E2  /  Get help](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-153) | A1, T1 |
| [C1  /  Cancellation](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-187) | D3 |
| [N1  /  Find the east gate](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-206) | D5, E2 |
| [X1  /  Extend parking](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-235) | D6, S1 |
| [R1  /  Thanks, Mohan](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-254) | D7 |
| [T1  /  Case opened](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-270) | E2, A1 |
| [V1  /  My vehicles](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-287) | A1, D3, S1 |
| [L1  /  Welcome back](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-313) | D1, L2 |
| [L2  /  Enter your code](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=7-333) | L1, A1 |
| [H1  /  Overview](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-98) | A1, H2, H3, H4, D1, H5 |
| [H2  /  Calendar](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-148) | H1, H7, H11 |
| [H3  /  Gate check](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-197) | H1, E2, H8 |
| [H4  /  Earnings](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-221) | H1, E2 |
| [H5  /  New site](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-246) | H1, H6 |
| [H6  /  Verification](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-274) | H5, H9 |
| [H7  /  Block time](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-297) | H2, H10 |
| [H8  /  Gate log](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-314) | H1 |
| [H9  /  Site review](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-329) | H1 |
| [H10  /  Closure saved](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=8-344) | H1 |
| [O1  /  Operations overview](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-130) | O2, O3, O4, O5 |
| [O2  /  Site reviews](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-210) | O1, O3, O4, O5, O6 |
| [O3  /  Support cases](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-265) | O1, O2, O4, O5, O7 |
| [O4  /  Settlement review](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-320) | O1, O2, O3, O5, O8 |
| [O5  /  Audit trail](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-375) | O1, O2, O3, O4 |
| [O6  /  Site decision](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-430) | O1, O3, O4, O5 |
| [O7  /  Site check requested](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-479) | O1, O2, O4, O5, O3 |
| [O8  /  Confirm release](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=9-528) | O1, O2, O3, O5, O4 |
| [C2  /  Refund tracking](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=10-181) | A1, E2, D1 |
| [C3  /  Cancel confirmed booking](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=10-198) | D5, C2 |
| [H11  /  Block bay B10](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=10-217) | H2, H12 |
| [H12  /  B10 closure](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC?node-id=10-233) | H1 |
