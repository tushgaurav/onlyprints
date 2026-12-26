// Shared form validation for checkout and the address book. The server always
// re-runs these; the client uses them for early feedback.

export const indianStates = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

export const PIN_PATTERN = '[1-9][0-9]{5}'
const pinRe = new RegExp('^' + PIN_PATTERN + '$')
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = (value) => emailRe.test(value) && value.length <= 254

const clean = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()

// Accepts "98765 43210", "+91 98765-43210", "098765 43210". Returns "+91XXXXXXXXXX" or ''.
export function normalizePhone(value) {
  const digits = String(value ?? '').replace(/[\s\-().]/g, '')
  const match = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits)
  return match ? '+91' + match[1] : ''
}

export const formatPhone = (phone) =>
  /^\+91\d{10}$/.test(phone) ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : phone

function text(values, errors, input, key, label, { min = 1, max = 120, optional } = {}) {
  const value = clean(input[key])
  values[key] = value
  if (!value) {
    if (!optional) errors[key] = `Enter ${label}.`
  } else if (value.length < min) errors[key] = `${label[0].toUpperCase() + label.slice(1)} is too short.`
  else if (value.length > max) errors[key] = `Keep ${label} under ${max} characters.`
}

function phone(values, errors, input, key) {
  values[key] = normalizePhone(input[key])
  if (!values[key]) errors[key] = 'Enter a 10-digit Indian mobile number.'
}

export function validateContact(input = {}) {
  const values = {},
    errors = {}
  text(values, errors, input, 'name', 'your name', { min: 2, max: 80 })
  const email = clean(input.email).toLowerCase()
  values.email = email
  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  phone(values, errors, input, 'phone')
  return { values, errors }
}

export function validateAddress(input = {}) {
  const values = {},
    errors = {}
  text(values, errors, input, 'label', 'a label', { max: 40, optional: true })
  text(values, errors, input, 'fullName', 'the recipient’s name', { min: 2, max: 80 })
  phone(values, errors, input, 'phone')
  text(values, errors, input, 'line1', 'a street address', { min: 3, max: 120 })
  text(values, errors, input, 'line2', 'address line 2', { max: 120, optional: true })
  text(values, errors, input, 'city', 'a city', { min: 2, max: 60 })
  values.state = clean(input.state)
  if (!indianStates.includes(values.state)) errors.state = 'Choose a state or union territory.'
  values.pin = clean(input.pin)
  if (!pinRe.test(values.pin)) errors.pin = 'Enter a six-digit PIN code.'
  values.country = 'India' // We only ship within India for now.
  return { values, errors }
}

export const hasErrors = (errors) => Object.keys(errors).length > 0
