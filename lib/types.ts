// lib/types.ts

export type Group = 'MPC' | 'BiPC' | 'CEC' | 'HEC';

export type SubjectScores = {
  subject1: number;
  subject2: number;
  subject3: number;
  subject4: number;
  subject5: number;
  subject6?: number; // Optional for groups with 5 subjects
};

export type Prediction = {
  id?: string;
  name: string;
  hallTicket: string;
  dob: string;
  yearOfStudy: string;
  district: string;  // Added
  parentPhone: string;
  group: Group;
  writingEamcet: boolean;
  eamcetEstimatedScore?: number;
  predictedScores: SubjectScores;
  actualScores?: SubjectScores;
  errorScore?: number; // Sum of |predicted - actual| for each subject
  verifiedStatus: 'PENDING' | 'VERIFIED' | 'FAILED' | 'INVALID';
  rank?: number;
  submittedAt: Date | string;
  isWinner?: boolean;
};

export type ContestConfig = {
  id: 'main';
  contestOpen: boolean;
  deadline: string;           // ISO string — form closes at this time
  verificationDate: string;   // ISO string — when agent will run
  resultsPublished: boolean;
  rewardDescription: string;
  totalEntries: number;
  verifiedEntries: number;
  announcement?: string;      // Optional banner message for students
};

export type AdminUser = {
  email: string;
  role: 'admin';
};
