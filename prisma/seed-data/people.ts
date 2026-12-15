// Fictional pods and employees. All names are made up for demo purposes.
// Employees are referenced elsewhere in the seed by `key` (their unique first name).

export type SeedEmployee = {
  key: string;
  name: string;
  pod: string;
  isPodLead?: boolean;
  /** Weekday numbers 0-6, 0 = Sunday. */
  preferredOffDays?: number[];
  preferenceStrength?: number;
};

export const PODS = ["Pod Phoenix", "Pod Falcon", "Pod Orion", "Pod Lotus"];

export const EMPLOYEES: SeedEmployee[] = [
  // ── Pod Phoenix ──
  { key: "Ananya", name: "Ananya Iyer", pod: "Pod Phoenix", isPodLead: true },
  // Case 7: prefers Sunday off, but owns an ALL_365 brand (preference vs coverage demo).
  { key: "Rohan", name: "Rohan Mehta", pod: "Pod Phoenix", preferredOffDays: [0], preferenceStrength: 2 },
  // Case 7: prefers Sunday off.
  { key: "Priya", name: "Priya Nair", pod: "Pod Phoenix", preferredOffDays: [0], preferenceStrength: 2 },
  { key: "Karthik", name: "Karthik Reddy", pod: "Pod Phoenix" },
  { key: "Sneha", name: "Sneha Kulkarni", pod: "Pod Phoenix" },
  { key: "Arjun", name: "Arjun Malhotra", pod: "Pod Phoenix" },
  { key: "Divya", name: "Divya Menon", pod: "Pod Phoenix" },
  { key: "Vikram", name: "Vikram Joshi", pod: "Pod Phoenix" }, // reliever (no primary brand)

  // ── Pod Falcon ──
  { key: "Rajesh", name: "Rajesh Pillai", pod: "Pod Falcon", isPodLead: true },
  // Case 7: prefers Saturday off.
  { key: "Meera", name: "Meera Desai", pod: "Pod Falcon", preferredOffDays: [6], preferenceStrength: 1 },
  { key: "Aditya", name: "Aditya Rao", pod: "Pod Falcon" },
  { key: "Kavya", name: "Kavya Sharma", pod: "Pod Falcon" },
  { key: "Nikhil", name: "Nikhil Bansal", pod: "Pod Falcon" },
  { key: "Pooja", name: "Pooja Saxena", pod: "Pod Falcon" },
  { key: "Siddharth", name: "Siddharth Bhat", pod: "Pod Falcon" },
  { key: "Tanvi", name: "Tanvi Gokhale", pod: "Pod Falcon" }, // reliever (no primary brand)

  // ── Pod Orion ──
  { key: "Neha", name: "Neha Chatterjee", pod: "Pod Orion", isPodLead: true },
  // Case 7: happy with either Saturday or Sunday off.
  { key: "Amit", name: "Amit Verma", pod: "Pod Orion", preferredOffDays: [0, 6], preferenceStrength: 1 },
  { key: "Ishita", name: "Ishita Ghosh", pod: "Pod Orion" },
  { key: "Rahul", name: "Rahul Saini", pod: "Pod Orion" },
  { key: "Shreya", name: "Shreya Patil", pod: "Pod Orion" },
  { key: "Varun", name: "Varun Choudhary", pod: "Pod Orion" },
  { key: "Lakshmi", name: "Lakshmi Subramanian", pod: "Pod Orion" },
  { key: "Manish", name: "Manish Tiwari", pod: "Pod Orion" }, // reliever (no primary brand)

  // ── Pod Lotus ──
  { key: "Farhan", name: "Farhan Qureshi", pod: "Pod Lotus", isPodLead: true },
  // Case 7: strongly prefers Sunday off.
  { key: "Swati", name: "Swati Mishra", pod: "Pod Lotus", preferredOffDays: [0], preferenceStrength: 3 },
  { key: "Deepak", name: "Deepak Yadav", pod: "Pod Lotus" },
  { key: "Nandini", name: "Nandini Krishnan", pod: "Pod Lotus" },
  { key: "Harsh", name: "Harsh Agarwal", pod: "Pod Lotus" },
  // Case 7: prefers Wednesday off (a mid-week preference).
  { key: "Ritika", name: "Ritika Sethi", pod: "Pod Lotus", preferredOffDays: [3], preferenceStrength: 1 },
  { key: "Gaurav", name: "Gaurav Pandey", pod: "Pod Lotus" },
  { key: "Aisha", name: "Aisha Khan", pod: "Pod Lotus" },
];
