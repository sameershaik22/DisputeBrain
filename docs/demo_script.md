# 60-Second Live Judge Demo Script

1. **0:00 – 0:12 | The Hook & Real Pain**
   - *"Merchants lose billions to friendly fraud—a customer buys a \$2,400 workstation, confirms delivery in chat, then tells Chase it never arrived. Generic AI tools lose 70% of these because they only look at today's invoice."*
2. **0:12 – 0:30 | Before vs. After (Split Screen)**
   - Click **"Run Hero Case ($2,400 · Chase 13.1)"**.
   - Point to the **Left Panel (Memory OFF — Stateless LLM)**: *"Without Hindsight, the LLM writes a polite 3-paragraph letter citing only the receipt. Result: **DENIED (-$2,400)**."*
   - Point to the **Right Panel (Hindsight Memory ON — Day 30)**: *"With Hindsight, it runs graph + temporal `recall` across 42 days, links the buyer's alt email via device fingerprint `dev_fp_99a2`, pulls their support chat confirming delivery, and applies Chase's learned Mental Model + Directive #1. Result: **WON (+$2,400 Recovered)**."*
3. **0:30 – 0:48 | Memory X-Ray (Prove It's Real)**
   - Open the **Memory X-Ray** panel. Show:
     - The exact 3 cross-channel memories recalled across time.
     - How `issuer_chase`'s **Mental Model** evolved from Dispute #1 to #30.
     - The active **Directives** promoted automatically after early losses.
4. **0:48 – 1:00 | The Learning Curve & Business Case**
   - Switch to **Learning Curve**: show win rate jumping from **28% (Day 1) → 76% (Day 30)** across 30 realistic disputes, recovering **\$26,000+** automatically.
   - Close: *"Would a SaaS or e-commerce merchant pay \$99/month for an agent that pays for itself on a single won dispute? Every single day."*

