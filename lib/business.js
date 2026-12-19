// The shop's public details, shown on /contact and quoted by the policy pages
// (app/(policies)). Payment providers compare them with the business's
// registration, so write them exactly as registered. Leave a value empty
// until it's known: the pages leave out whatever is empty.
export const business = {
  name: 'OnlyPrints',
  // The registered name payments are taken under (a company, a firm or the
  // proprietor), when it isn't the brand name.
  legalName: '',
  // Order emails come from this address and customers reply to it, so it
  // must be a mailbox someone reads.
  email: 'hello@onlyprints.site',
  // As '+91XXXXXXXXXX'.
  phone: '',
  // The registered or operating address, one line per entry.
  address: [],
  gstin: '',
  // Who handles complaints: a name, and a designation if there is one.
  grievanceOfficer: '',
  // The city whose courts hear disputes, for example 'Bengaluru'.
  jurisdiction: '',
}
