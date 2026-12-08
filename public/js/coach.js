// "Abhi kya karein": one plain line per role per phase, plus a strategy nudge.
// Written to sound like a friend at the next stall, not a manual.
export const COACH = {
  K: {
    khabar: ['Read the board for what the town wants today and what is arriving.', 'Note the crops the NPC farmers flood. You do not want to be the fourth cart of tomatoes.'],
    taiyaari: ['Declare a grade for each lot, set a hidden reserve, then plan tomorrow’s harvest.', 'A bluff earns now and costs at the audit. If you must bluff, do it on a crop nobody has inspected yet.'],
    boli: ['The Dukaandaars are bidding on your lots. Nothing to do but watch the platform.', 'Lots that don’t sell move to your yard. They keep, but each night costs you.'],
    bazaar: ['Offer leftover stock to the godown if a price is posted, and check tomorrow’s plan.', 'A godown sale pays no fee. A small sure sale often beats a big maybe.'],
    kaamkaaj: ['Build one space on your road, or save the cash.', 'Early upgrades pay back over more days. After Day 4, most of them won’t.'],
    hisaab: ['Read your bahi. Every line is money you made or lost today.', 'If sell-through is low, grow less. If it is near 100%, you left money on the table.'],
  },
  D: {
    khabar: ['Check prices and arrivals. Big arrivals mean cheap lots at the Boli.', 'Mela day lifts every shopper. Stock up the day before.'],
    taiyaari: ['Kisans are grading their lots. Read the declared grades and the asking bhaav.', 'A Grade A lot from a Kisan caught yesterday deserves a second look.'],
    boli: ['Set units and a sealed price for each lot you want. Highest bids fill first.', 'Bid under bhaav and you profit at shelf price. Bid over and you are buying the crowd.'],
    bazaar: ['Answer the Grahak’s wanted list with asks. The rest goes to walk-in shoppers.', 'The Grahak pays more than walk-ins, but only if your ask is the lowest.'],
    kaamkaaj: ['Build one space on your road, or save the cash.', 'Cold storage turns a two-day tomato into a four-day tomato.'],
    hisaab: ['Read the bahi. Watch what rotted on the shelf.', 'Rotten stock is the quiet killer. Buy less of what spoils fast.'],
  },
  G: {
    khabar: ['Check what is cheap today and what your basket needs by when.', 'A fall in bhaav is your best friend. Buy ahead on long-shelf goods.'],
    taiyaari: ['Pin your wanted list: what, how many, minimum grade and a hidden maximum price.', 'Set the maximum too low and nobody fills you. Too high and you overpay.'],
    boli: ['The shops are buying from the Kisans. Your list is already up on the board.', 'Watch which shops win the lots. They are the ones who will answer you.'],
    bazaar: ['Sellers are pinning asks against your list. It fills at the close.', 'Anything still unfilled can be posted again tomorrow.'],
    kaamkaaj: ['Build one space on your road, or save the purse.', 'Savings count for a quarter of your score. Spend only what earns back.'],
    hisaab: ['See which lines filled, at what price, and what is still due.', 'A late line still counts, just for less. Never give up on an essential.'],
  },
  M: {
    khabar: ['Read the board. Your fee from yesterday is in force today.', 'Market trust is 30% of your score. Every honest jaanch keeps it up.'],
    taiyaari: ['Set tomorrow’s fee and use your jaanch on the lots that look too good.', 'A Grade A lot priced like a Grade B is either a bargain or a bluff.'],
    boli: ['The Boli runs on your platform. Every sale pays you the fee.', 'Fewer sales at a high fee can earn less than many at a low one.'],
    bazaar: ['Inspect shop stock if you suspect relabelling, and post godown prices.', 'Buy gluts cheap into the godown and sell them when the town runs short.'],
    kaamkaaj: ['Build one space on Kacheri Marg, or keep the fund.', 'A vigilance cell gives one more jaanch a day, for the rest of the season.'],
    hisaab: ['Fees, godown and upkeep. Check the fund moved the right way.', 'Upkeep is fixed. Throughput is what pays for it.'],
  },
};

// The last day changes what makes sense: nothing grown or built now can pay back.
export const LAST_DAY = {
  K: { taiyaari: ['Declare a grade and a hidden reserve for each lot. There is no harvest to plan: this is the last market day.', 'Whatever does not sell today is worth nothing tonight. A lower reserve sells the whole lot.'], bazaar: ['Offer every leftover crate to the godown if a price is posted.', 'Tonight unsold stock is worth nothing. Any sale beats none.'] },
  D: { boli: ['Bid only for what you can sell today: the season ends tonight.', 'Stock left on your shelf at the close earns nothing.'] },
  G: { taiyaari: ['Last chance: pin every essential still due, with maximums high enough to fill.', 'An unmet essential costs more at the final count than a few rupees of overpaying.'] },
  M: { taiyaari: ['Use your jaanch on the lots that look too good. No fee to set: there is no tomorrow.', 'Market trust is 30% of your score, and the audit is tonight.'] },
  all: { kaamkaaj: ['Nothing to build on the last day. Tap ready and head to the Hisaab.', 'Every rupee you kept counts toward your score.'] },
};

