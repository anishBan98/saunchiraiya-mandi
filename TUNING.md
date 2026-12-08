# Tuning log

These changes from Design v2.0 were needed to make the game playable. Each one comes from bot simulation (`npm run sim`) and the rules tests.

| Value | v2.0 | Now | Why |
| --- | --- | --- | --- |
| Daily upkeep (all roles) | ₹500 | ₹250 | At ₹500, Dukaandaar and Maalik returns went negative in most seasons |
| Kisan return benchmark | flat | 15% / 35% / 15% for 4 / 5 / 6 players | A 5-player table has one more shop bidding, so Kisans earn more |
| Dukaandaar return benchmark | flat | 8% / 5% / 5% | |
| Dukaandaar customer benchmark | | 60% | Walk-in demand is split between shops |
| Grahak basket / value / savings | | 60% / 0.85 / 25% | |
| Maalik return / throughput / trust | | 10% / 80% / 95% | |
| Grade A basket lines | common | peak day only, seasons of 3+ days, at most one line | A list that is mostly Grade A could never fill |
| Grahak default maximum | 1.0× bhaav | 1.1× bhaav | At 1.0×, lines rarely filled and Grahaks scored near 0 |

Return benchmarks are pro-rated while the season runs, so the live leaderboard does not punish early investment.

## Open items

- **Maalik.** Averages about 69 against roughly 85 to 106 for the other trades. Try a lower throughput benchmark (around 70%), or a godown sale margin that counts toward return.
- **Dukaandaar** wins about 60% of bot seasons. A human Grahak and Maalik will push back on this, but watch it in playtests.
- **Bluff payoff.** Bots bluff about 25% of the time on lots nobody has inspected. The audit penalty should make a bluff a coin flip, not a sure thing. Check this with human players.
