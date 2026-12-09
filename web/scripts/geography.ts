/**
 * The states and districts a complaint can go to (plan §8.4). Seeded by `npm run seed` and, on its own, by
 * `npm run db:districts` (safe to run again: it only adds or renames, never removes).
 *
 * 9 Dec 2026: grown from 6 districts in 4 states to the main districts of every large state and union territory.
 * Where the district's name is not the city people know, the city follows in brackets. Codes are `<state>-<3 letters>`
 * and never change once used (cases and accounts store the district by id; the profile stores the code).
 * Only the police liaison belongs to a district (4 Dec 2026), so a district without one still reaches the NHAA team.
 */
export interface StateSeed {
  code: string;
  name: string;
  districts: readonly (readonly [code: string, name: string])[];
}

export const STATES: readonly StateSeed[] = [
  { code: "AP", name: "Andhra Pradesh", districts: [["AP-VSP", "Visakhapatnam"], ["AP-NTR", "NTR (Vijayawada)"], ["AP-GNT", "Guntur"], ["AP-KNL", "Kurnool"], ["AP-TPT", "Tirupati"]] },
  { code: "AS", name: "Assam", districts: [["AS-KMM", "Kamrup Metropolitan (Guwahati)"], ["AS-DBR", "Dibrugarh"], ["AS-CCH", "Cachar (Silchar)"]] },
  { code: "BR", name: "Bihar", districts: [["BR-PAT", "Patna"], ["BR-GAY", "Gaya"], ["BR-MUZ", "Muzaffarpur"], ["BR-BGP", "Bhagalpur"], ["BR-DBG", "Darbhanga"]] },
  { code: "CH", name: "Chandigarh", districts: [["CH-CHD", "Chandigarh"]] },
  { code: "CG", name: "Chhattisgarh", districts: [["CG-RPR", "Raipur"], ["CG-BSP", "Bilaspur"], ["CG-DRG", "Durg"]] },
  { code: "DL", name: "Delhi", districts: [["DL-NDL", "New Delhi"], ["DL-CEN", "Central Delhi"], ["DL-SOU", "South Delhi"], ["DL-EST", "East Delhi"], ["DL-NOR", "North Delhi"], ["DL-WST", "West Delhi"]] },
  { code: "GA", name: "Goa", districts: [["GA-NGA", "North Goa (Panaji)"], ["GA-SGA", "South Goa (Margao)"]] },
  { code: "GJ", name: "Gujarat", districts: [["GJ-AMD", "Ahmedabad"], ["GJ-SRT", "Surat"], ["GJ-VAD", "Vadodara"], ["GJ-RJT", "Rajkot"], ["GJ-BVN", "Bhavnagar"]] },
  { code: "HR", name: "Haryana", districts: [["HR-GGM", "Gurugram"], ["HR-FBD", "Faridabad"], ["HR-HSR", "Hisar"], ["HR-RTK", "Rohtak"]] },
  { code: "HP", name: "Himachal Pradesh", districts: [["HP-SML", "Shimla"], ["HP-KGR", "Kangra (Dharamshala)"]] },
  { code: "JK", name: "Jammu and Kashmir", districts: [["JK-JMU", "Jammu"], ["JK-SXR", "Srinagar"]] },
  { code: "JH", name: "Jharkhand", districts: [["JH-RNC", "Ranchi"], ["JH-ESB", "East Singhbhum (Jamshedpur)"], ["JH-DHN", "Dhanbad"]] },
  { code: "KA", name: "Karnataka", districts: [["KA-BLR", "Bengaluru Urban"], ["KA-MYS", "Mysuru"], ["KA-KLB", "Kalaburagi"], ["KA-BGM", "Belagavi"], ["KA-DWD", "Dharwad (Hubballi)"]] },
  { code: "KL", name: "Kerala", districts: [["KL-TVM", "Thiruvananthapuram"], ["KL-EKM", "Ernakulam (Kochi)"], ["KL-KKD", "Kozhikode"], ["KL-TSR", "Thrissur"]] },
  { code: "MP", name: "Madhya Pradesh", districts: [["MP-BPL", "Bhopal"], ["MP-IDR", "Indore"], ["MP-JBP", "Jabalpur"], ["MP-GWL", "Gwalior"], ["MP-UJN", "Ujjain"]] },
  {
    code: "MH",
    name: "Maharashtra",
    districts: [
      ["MH-PUN", "Pune"],
      ["MH-NAG", "Nagpur"],
      ["MH-MUM", "Mumbai City"],
      ["MH-MSU", "Mumbai Suburban"],
      ["MH-THN", "Thane"],
      ["MH-NSK", "Nashik"],
      ["MH-AUR", "Chhatrapati Sambhajinagar"],
      ["MH-SOL", "Solapur"],
      ["MH-KOP", "Kolhapur"],
      ["MH-AMR", "Amravati"],
      ["MH-NAN", "Nanded"],
      ["MH-LTR", "Latur"],
    ],
  },
  { code: "MN", name: "Manipur", districts: [["MN-IMW", "Imphal West"]] },
  { code: "ML", name: "Meghalaya", districts: [["ML-EKH", "East Khasi Hills (Shillong)"]] },
  { code: "OD", name: "Odisha", districts: [["OD-KHO", "Khordha (Bhubaneswar)"], ["OD-CTC", "Cuttack"], ["OD-GJM", "Ganjam (Berhampur)"], ["OD-SBP", "Sambalpur"]] },
  { code: "PY", name: "Puducherry", districts: [["PY-PDY", "Puducherry"]] },
  { code: "PB", name: "Punjab", districts: [["PB-LDH", "Ludhiana"], ["PB-ASR", "Amritsar"], ["PB-JAL", "Jalandhar"], ["PB-PTL", "Patiala"]] },
  { code: "RJ", name: "Rajasthan", districts: [["RJ-JPR", "Jaipur"], ["RJ-JDH", "Jodhpur"], ["RJ-UDR", "Udaipur"], ["RJ-KOT", "Kota"], ["RJ-AJM", "Ajmer"], ["RJ-BKN", "Bikaner"]] },
  {
    code: "TN",
    name: "Tamil Nadu",
    districts: [
      ["TN-CHN", "Chennai"],
      ["TN-MDU", "Madurai"],
      ["TN-CBE", "Coimbatore"],
      ["TN-TRY", "Tiruchirappalli"],
      ["TN-SLM", "Salem"],
      ["TN-TEN", "Tirunelveli"],
      ["TN-TNJ", "Thanjavur"],
      ["TN-VLR", "Vellore"],
      ["TN-ERD", "Erode"],
    ],
  },
  { code: "TG", name: "Telangana", districts: [["TG-HYD", "Hyderabad"], ["TG-RRD", "Ranga Reddy"], ["TG-HNK", "Hanumakonda (Warangal)"], ["TG-KNR", "Karimnagar"]] },
  { code: "TR", name: "Tripura", districts: [["TR-WTR", "West Tripura (Agartala)"]] },
  {
    code: "UP",
    name: "Uttar Pradesh",
    districts: [
      ["UP-LKO", "Lucknow"],
      ["UP-KNP", "Kanpur Nagar"],
      ["UP-VNS", "Varanasi"],
      ["UP-PRY", "Prayagraj"],
      ["UP-AGR", "Agra"],
      ["UP-GZB", "Ghaziabad"],
      ["UP-GBN", "Gautam Buddh Nagar (Noida)"],
      ["UP-MRT", "Meerut"],
      ["UP-GKP", "Gorakhpur"],
      ["UP-BRL", "Bareilly"],
      ["UP-ALG", "Aligarh"],
    ],
  },
  { code: "UK", name: "Uttarakhand", districts: [["UK-DDN", "Dehradun"], ["UK-HDW", "Haridwar"], ["UK-NTL", "Nainital (Haldwani)"]] },
  {
    code: "WB",
    name: "West Bengal",
    districts: [
      ["WB-KOL", "Kolkata"],
      ["WB-HWH", "Howrah"],
      ["WB-N24", "North 24 Parganas"],
      ["WB-S24", "South 24 Parganas"],
      ["WB-PBR", "Paschim Bardhaman (Asansol, Durgapur)"],
      ["WB-DJL", "Darjeeling"],
      ["WB-MSD", "Murshidabad"],
      ["WB-NDA", "Nadia"],
    ],
  },
];
