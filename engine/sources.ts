export interface Source {
  publisher: string;
  url: string;
  /** Word for word from the page. */
  quote: string;
  checked: string;
}

/** Every outside fact the product states. The engine and the interface both read this list. */
export const SOURCES = {
  "hsbc-cancels": {
    publisher: "HSBC UK",
    url: "https://www.hsbc.co.uk/help/life-events/bereavement/faqs/",
    quote:
      "For sole accounts, we’re legally obliged to cancel any standing orders or Direct Debits, including utility bills, mortgage or loan payments and home insurance.",
    checked: "2026-12-31",
  },
  "hsbc-list": {
    publisher: "HSBC UK",
    url: "https://www.hsbc.co.uk/help/life-events/bereavement/faqs/",
    quote:
      "Our Bereavement Support Team can provide the Personal Representative(s) with a list of the standing orders and Direct Debits on the deceased’s accounts, once we’ve verified their identity and address.",
    checked: "2026-12-31",
  },
  "barclays-cancels": {
    publisher: "Barclays",
    url: "https://www.barclays.co.uk/what-to-do-when-someone-dies/",
    quote:
      "Sole accounts – we’ll freeze any sole accounts in their name and cancel all Direct Debits and standing orders.",
    checked: "2026-12-31",
  },
  "barclays-pays": {
    publisher: "Barclays",
    url: "https://www.barclays.co.uk/what-to-do-when-someone-dies/",
    quote: "You can use the money in their accounts to pay for priority bills and cover funeral costs",
    checked: "2026-12-31",
  },
  "natwest-cancels": {
    publisher: "NatWest",
    url: "https://www.natwest.com/life-moments/bereavement.html",
    quote: "Cancel direct debits and standing orders.",
    checked: "2026-12-31",
  },
  "natwest-pays": {
    publisher: "NatWest",
    url: "https://www.natwest.com/life-moments/bereavement.html",
    quote: "Household bills, council tax, and utility bills – one bill per individual company.",
    checked: "2026-12-31",
  },
  "rbs-cancels": {
    publisher: "Royal Bank of Scotland",
    url: "https://www.rbs.co.uk/life-moments/bereavement.html",
    quote: "Cancel direct debits and standing orders.",
    checked: "2026-12-31",
  },
  "rbs-pays": {
    publisher: "Royal Bank of Scotland",
    url: "https://www.rbs.co.uk/life-moments/bereavement.html",
    quote: "At this step, we can pay other bills from the account.",
    checked: "2026-12-31",
  },
  "santander-cancels": {
    publisher: "Santander",
    url: "https://www.santander.co.uk/personal/support/customer-support/bereavement",
    quote: "Once we've received proof of death, we'll stop Direct Debits and standing orders.",
    checked: "2026-12-31",
  },
  "santander-cards": {
    publisher: "Santander",
    url: "https://www.santander.co.uk/personal/support/customer-support/bereavement",
    quote:
      "If the customer had any ongoing payments or recurring card transactions, they might still be taken from the account while it remains open.",
    checked: "2026-12-31",
  },
  "first-direct-cancels": {
    publisher: "first direct",
    url: "https://www.firstdirect.com/help/life-events/bereavement/",
    quote:
      "This means that all payments out of the account will be stopped including any direct debits or standing orders.",
    checked: "2026-12-31",
  },
  "notification-times": {
    publisher: "Death Notification Service",
    url: "https://www.deathnotificationservice.co.uk/",
    quote: "Please note that if a bank holiday occurs these timescales will be moved on by one day",
    checked: "2026-12-31",
  },
  "bank-holidays": {
    publisher: "GOV.UK",
    url: "https://www.gov.uk/bank-holidays.json",
    quote: "",
    checked: "2026-12-31",
  },
  "supply-continues": {
    publisher: "Citizens Advice",
    url: "https://www.citizensadvice.org.uk/family/death-and-wills/what-to-do-after-a-death/",
    quote:
      "Utility companies will keep providing services while the person’s money and property are being dealt with.",
    checked: "2026-12-31",
  },
  "protect-first": {
    publisher: "Settle",
    url: "https://settleprobate.co.uk/guides/direct-debits-after-death",
    quote: "Before you tell the bank: the payments to protect",
    checked: "2026-12-31",
  },
  "no-card": {
    publisher: "Settle",
    url: "https://settleprobate.co.uk/guides/direct-debits-after-death",
    quote:
      "Please do not use the person's bank card or online banking after the death, even for a bill you know is owed.",
    checked: "2026-12-31",
  },
  "joint-continues": {
    publisher: "Settle",
    url: "https://settleprobate.co.uk/guides/direct-debits-after-death",
    quote:
      "A joint bank account normally passes straight to the surviving account holder, so it is not frozen and its direct debits keep going.",
    checked: "2026-12-31",
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
