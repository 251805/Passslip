/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LeavePremisesDetails {
  intendedDepartureTime: string;
  intendedArrivalTime: string;
}

export interface DeviateTimeDetails {
  fromTime: string;
  toTime: string;
  purpose: "Official" | "Personal" | "";
}

export interface Approvals {
  chiefOfOfficeName: string;
  chiefOfOfficeSigned: boolean;
  chiefOfOfficeSignatureData?: string; // Base64 signature image
  chiefOfOfficeApprovedAt?: string;
  municipalAdministratorName: string;
  municipalAdministratorSigned: boolean;
  municipalAdministratorSignatureData?: string; // Base64 signature image
  municipalAdministratorApprovedAt?: string;
}

export interface OfficerOfTheDayDetails {
  actualDepartureTime: string;
  actualArrivalTime: string;
  officerName: string;
  officerSigned: boolean;
  officerSignatureData?: string; // Base64 signature image
  recordedAt?: string;
}

export interface CertificateOfAppearance {
  visitorName: string;
  appearanceLocation: string; // e.g. "Brgy. Centro" or "Office of the Mayor"
  appearanceDate: string;
  appearanceTime: string; // e.g. "10:30 AM"
  purpose: string;
  signedByName: string;
  signedPosition: string;
  signedDate: string;
  signedSignatureData?: string; // Base64 signature image
  agencyBrgyOffice: string;
  agencyAddress: string;
  agencyTelNo: string;
}

export type PassSlipStatus = "pending" | "approved" | "completed" | "rejected";

export interface PassSlip {
  id: string;
  controlNo: string;
  employeeName: string;
  employeeSignatureData?: string; // Base64 signature image
  date: string;
  requestType: "leave_premises" | "deviate_time";
  leavePremises: LeavePremisesDetails;
  deviateTime: DeviateTimeDetails;
  reason: string;
  approvals: Approvals;
  officerOfTheDay: OfficerOfTheDayDetails;
  certificateOfAppearance: CertificateOfAppearance;
  certificateOfAppearanceEnabled?: boolean;
  status: PassSlipStatus;
  createdAt: string;
}

export interface ValidationErrors {
  employeeName?: string;
  date?: string;
  controlNo?: string;
  reason?: string;
  leavePremises?: {
    intendedDepartureTime?: string;
    intendedArrivalTime?: string;
  };
  deviateTime?: {
    fromTime?: string;
    toTime?: string;
    purpose?: string;
  };
  certificateOfAppearance?: {
    visitorName?: string;
    appearanceLocation?: string;
    appearanceDate?: string;
    purpose?: string;
    signedByName?: string;
    signedPosition?: string;
    signedDate?: string;
  };
}
