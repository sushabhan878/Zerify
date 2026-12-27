/** Dialling codes, with India first. Countries that share a code are listed together. */
export const PHONE_CODES = [
  ['+91', 'India'], ['+1', 'United States, Canada'], ['+44', 'United Kingdom'], ['+971', 'United Arab Emirates'], ['+61', 'Australia'], ['+65', 'Singapore'],
  ['+93', 'Afghanistan'], ['+54', 'Argentina'], ['+43', 'Austria'], ['+973', 'Bahrain'], ['+880', 'Bangladesh'], ['+32', 'Belgium'], ['+975', 'Bhutan'], ['+55', 'Brazil'], ['+56', 'Chile'], ['+86', 'China'], ['+57', 'Colombia'], ['+420', 'Czechia'],
  ['+45', 'Denmark'], ['+20', 'Egypt'], ['+251', 'Ethiopia'], ['+358', 'Finland'], ['+33', 'France'], ['+49', 'Germany'], ['+233', 'Ghana'], ['+30', 'Greece'], ['+852', 'Hong Kong'], ['+36', 'Hungary'], ['+62', 'Indonesia'], ['+98', 'Iran'], ['+964', 'Iraq'],
  ['+353', 'Ireland'], ['+972', 'Israel'], ['+39', 'Italy'], ['+81', 'Japan'], ['+962', 'Jordan'], ['+254', 'Kenya'], ['+965', 'Kuwait'], ['+961', 'Lebanon'], ['+60', 'Malaysia'], ['+960', 'Maldives'], ['+230', 'Mauritius'], ['+52', 'Mexico'], ['+212', 'Morocco'],
  ['+95', 'Myanmar'], ['+977', 'Nepal'], ['+31', 'Netherlands'], ['+64', 'New Zealand'], ['+234', 'Nigeria'], ['+47', 'Norway'], ['+968', 'Oman'], ['+92', 'Pakistan'], ['+51', 'Peru'], ['+63', 'Philippines'], ['+48', 'Poland'], ['+351', 'Portugal'],
  ['+974', 'Qatar'], ['+40', 'Romania'], ['+7', 'Russia, Kazakhstan'], ['+250', 'Rwanda'], ['+966', 'Saudi Arabia'], ['+27', 'South Africa'], ['+82', 'South Korea'], ['+34', 'Spain'], ['+94', 'Sri Lanka'], ['+46', 'Sweden'], ['+41', 'Switzerland'],
  ['+886', 'Taiwan'], ['+255', 'Tanzania'], ['+66', 'Thailand'], ['+216', 'Tunisia'], ['+90', 'Türkiye'], ['+256', 'Uganda'], ['+380', 'Ukraine'], ['+598', 'Uruguay'], ['+998', 'Uzbekistan'], ['+58', 'Venezuela'], ['+84', 'Vietnam'], ['+260', 'Zambia'], ['+263', 'Zimbabwe'],
].map(([value, country]) => ({ value, label: `${value} ${country}` }));
