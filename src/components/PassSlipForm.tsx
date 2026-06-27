/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  PassSlip, 
  ValidationErrors, 
  PassSlipStatus 
} from "../types";
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  query, 
  orderBy, 
  limit 
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { Save, AlertCircle, FileText, FileCheck, CheckCircle, Clock, X } from "lucide-react";
import SignaturePad from "./SignaturePad";

interface PassSlipFormProps {
  initialSlip?: PassSlip | null;
  onSaved: (slip: PassSlip) => void;
  onCancel: () => void;
}

const DEFAULT_SLIP = (): PassSlip => {
  const today = new Date().toISOString().split("T")[0];
  return {
    id: "",
    controlNo: "",
    employeeName: "",
    date: today,
    requestType: "leave_premises",
    leavePremises: {
      intendedDepartureTime: "",
      intendedArrivalTime: ""
    },
    deviateTime: {
      fromTime: "",
      toTime: "",
      purpose: "Official"
    },
    reason: "",
    approvals: {
      chiefOfOfficeName: "",
      chiefOfOfficeSigned: false,
      municipalAdministratorName: "",
      municipalAdministratorSigned: false
    },
    officerOfTheDay: {
      actualDepartureTime: "",
      actualArrivalTime: "",
      officerName: "",
      officerSigned: false
    },
    certificateOfAppearance: {
      visitorName: "",
      appearanceLocation: "",
      appearanceDate: "",
      appearanceTime: "",
      purpose: "",
      signedByName: "",
      signedPosition: "",
      signedDate: "",
      agencyBrgyOffice: "",
      agencyAddress: "",
      agencyTelNo: ""
    },
    certificateOfAppearanceEnabled: false,
    status: "pending",
    createdAt: new Date().toISOString()
  };
};

export default function PassSlipForm({
  initialSlip,
  onSaved,
  onCancel
}: PassSlipFormProps) {
  const [formData, setFormData] = useState<PassSlip>(DEFAULT_SLIP());
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Initialize with initialSlip if editing
  useEffect(() => {
    if (initialSlip) {
      setFormData({ ...initialSlip });
    } else {
      setFormData(DEFAULT_SLIP());
      generateControlNumber();
    }
  }, [initialSlip]);

  const generateControlNumber = async () => {
    try {
      const q = query(collection(db, "passSlips"), orderBy("createdAt", "desc"), limit(1));
      const querySnapshot = await getDocs(q);
      let nextNum = 1;
      if (!querySnapshot.empty) {
        const lastSlip = querySnapshot.docs[0].data() as PassSlip;
        const lastNum = parseInt(lastSlip.controlNo, 10);
        if (!isNaN(lastNum)) {
          nextNum = lastNum + 1;
        }
      }
      setFormData(prev => ({
        ...prev,
        controlNo: String(nextNum).padStart(4, "0")
      }));
    } catch (e) {
      // Fallback local random generator if firebase list fails
      const randNum = Math.floor(1000 + Math.random() * 9000);
      setFormData(prev => ({
        ...prev,
        controlNo: String(randNum)
      }));
    }
  };

  const validateForm = (): boolean => {
    const tempErrors: ValidationErrors = {};
    let isValid = true;

    if (!formData.employeeName.trim()) {
      tempErrors.employeeName = "Employee Name is required";
      isValid = false;
    }
    if (!formData.date) {
      tempErrors.date = "Date is required";
      isValid = false;
    }
    if (!formData.controlNo.trim()) {
      tempErrors.controlNo = "Control Number is required";
      isValid = false;
    }
    if (!formData.reason.trim()) {
      tempErrors.reason = "Reason for permission is required";
      isValid = false;
    }

    if (formData.requestType === "leave_premises") {
      const lpErrors: any = {};
      if (!formData.leavePremises.intendedDepartureTime) {
        lpErrors.intendedDepartureTime = "Intended Departure Time is required";
        isValid = false;
      }
      if (Object.keys(lpErrors).length > 0) {
        tempErrors.leavePremises = lpErrors;
      }
    } else if (formData.requestType === "deviate_time") {
      const dtErrors: any = {};
      if (!formData.deviateTime.fromTime) {
        dtErrors.fromTime = "From Time is required";
        isValid = false;
      }
      if (!formData.deviateTime.toTime) {
        dtErrors.toTime = "To Time is required";
        isValid = false;
      }
      if (!formData.deviateTime.purpose) {
        dtErrors.purpose = "Purpose is required";
        isValid = false;
      }
      if (Object.keys(dtErrors).length > 0) {
        tempErrors.deviateTime = dtErrors;
      }
    }

    setErrors(tempErrors);
    return isValid;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("handleSave called");
    if (!validateForm()) {
      console.log("Validation failed");
      return;
    }
    console.log("Validation passed, isSaving=true");

    setIsSaving(true);
    try {
      console.log("Starting setDoc");
      const finalId = formData.id || doc(collection(db, "passSlips")).id;
      
      // Compute status based on completed sections
      let status: PassSlipStatus = "pending";
      
      // If we have approvals, transition status
      const hasApprovals = 
        (formData.approvals.chiefOfOfficeSigned && formData.approvals.chiefOfOfficeName) || 
        (formData.approvals.municipalAdministratorSigned && formData.approvals.municipalAdministratorName);
      
      if (hasApprovals) {
        status = "approved";
      }

      // If officer of the day fills it out, it becomes completed
      const isCompleted = 
        formData.officerOfTheDay.actualDepartureTime && 
        formData.officerOfTheDay.actualArrivalTime && 
        formData.officerOfTheDay.officerName;
        
      if (isCompleted) {
        status = "completed";
      }

      const finalSlip: PassSlip = {
        ...formData,
        id: finalId,
        status,
        certificateOfAppearanceEnabled: true,
        certificateOfAppearance: formData.certificateOfAppearance
      };

      await setDoc(doc(db, "passSlips", finalId), finalSlip);
      console.log("setDoc successful");
      
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onSaved(finalSlip);
      }, 1000);
    } catch (e) {
      console.error("Error saving slip:", e);
      alert("Failed to save to Firestore database. Please check your internet connection.");
    } finally {
      console.log("handleSave finally, isSaving=false");
      setIsSaving(false);
    }
  };

  const handleTextChange = (path: string, val: string) => {
    const keys = path.split(".");
    setFormData(prev => {
      const copy = { ...prev };
      let current: any = copy;
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = val;
      return copy;
    });
  };

  return (
    <div id="pass-slip-form-container" className="bg-white rounded-md border border-slate-200 shadow-md max-w-3xl mx-auto overflow-hidden">
      <div className="bg-slate-900 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white border-b border-slate-800">
        <div className="flex items-center gap-2">
          <FileText className="text-indigo-400 shrink-0" size={20} />
          <h2 className="font-extrabold text-xs sm:text-sm uppercase tracking-wider">
            {formData.id ? "Edit Pass / Time Slip" : "Create New Pass / Time Slip"}
          </h2>
        </div>
        <div className="flex items-center">
          <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded text-[10px] sm:text-xs text-indigo-300 border border-slate-700 font-mono w-full sm:w-auto justify-center">
            <Clock size={12} className="shrink-0" />
            <span>Control No: {formData.controlNo || "Generating..."}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-6 sm:space-y-8 divide-y divide-slate-100">
        
        {/* SECTION 1: REQUESTING EMPLOYEE */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-950 text-xs flex items-center gap-2 uppercase tracking-widest text-indigo-600">
              <span className="w-1 h-3.5 bg-indigo-600 rounded-sm"></span>
              To be filled up by the requesting Employee
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Printed Name/Signature of Employee <span className="text-red-500">*</span>
              </label>
              <input
                id="form-employee-name"
                type="text"
                placeholder="e.g. John"
                value={formData.employeeName}
                onChange={e => handleTextChange("employeeName", e.target.value)}
                className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  errors.employeeName ? "border-red-400 bg-red-50/20" : "border-slate-200"
                }`}
              />
              {errors.employeeName && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.employeeName}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                id="form-date"
                type="date"
                value={formData.date}
                onChange={e => handleTextChange("date", e.target.value)}
                className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  errors.date ? "border-red-400 bg-red-50/20" : "border-slate-200"
                }`}
              />
              {errors.date && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.date}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Control Number <span className="text-red-500">*</span>
            </label>
            <input
              id="form-control-no"
              type="text"
              value={formData.controlNo}
              onChange={e => handleTextChange("controlNo", e.target.value)}
              placeholder="e.g. 0011"
              className={`w-full max-w-xs border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono ${
                errors.controlNo ? "border-red-400 bg-red-50/20" : "border-slate-200"
              }`}
            />
            {errors.controlNo && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle size={12} /> {errors.controlNo}
              </p>
            )}
          </div>

          <div className="bg-slate-50 rounded-md p-4 border border-slate-200/60 space-y-4">
            <label className="block text-xs font-black text-slate-800 uppercase tracking-widest">
              Permission is requested to:
            </label>
            
            <div className="flex flex-col gap-4">
              {/* Option A: Leave premises */}
              <div className="border border-slate-200 rounded p-3 bg-white hover:border-indigo-200 transition-colors">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="form-request-type-leave"
                    type="radio"
                    name="requestType"
                    checked={formData.requestType === "leave_premises"}
                    onChange={() => setFormData(prev => ({ ...prev, requestType: "leave_premises" }))}
                    className="mt-1 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-slate-900">Leave the office premises during office hours from:</span>
                    
                    {formData.requestType === "leave_premises" && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pl-1 pt-1 border-t border-slate-100">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Intended time of Departure <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="form-intended-departure"
                            type="time"
                            value={formData.leavePremises.intendedDepartureTime}
                            onChange={e => handleTextChange("leavePremises.intendedDepartureTime", e.target.value)}
                            className={`w-full border rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                              errors.leavePremises?.intendedDepartureTime ? "border-red-400 bg-red-50/20" : "border-slate-200"
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            To intended time of Arrival
                          </label>
                          <input
                            id="form-intended-arrival"
                            type="time"
                            value={formData.leavePremises.intendedArrivalTime}
                            onChange={e => handleTextChange("leavePremises.intendedArrivalTime", e.target.value)}
                            className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>
              </div>

              {/* Option B: Deviate from fixed time */}
              <div className="border border-slate-200 rounded p-3 bg-white hover:border-indigo-200 transition-colors">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="form-request-type-deviate"
                    type="radio"
                    name="requestType"
                    checked={formData.requestType === "deviate_time"}
                    onChange={() => setFormData(prev => ({ ...prev, requestType: "deviate_time" }))}
                    className="mt-1 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-slate-900">Deviate from my fixed time of arrival</span>
                    
                    {formData.requestType === "deviate_time" && (
                      <div className="mt-3 space-y-3 pl-1 pt-1 border-t border-slate-100">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              From (fixed time) <span className="text-red-500">*</span>
                            </label>
                            <input
                              id="form-deviate-from"
                              type="time"
                              value={formData.deviateTime.fromTime}
                              onChange={e => handleTextChange("deviateTime.fromTime", e.target.value)}
                              className={`w-full border rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                                errors.deviateTime?.fromTime ? "border-red-400 bg-red-50/20" : "border-slate-200"
                              }`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              to (fixed time) <span className="text-red-500">*</span>
                            </label>
                            <input
                              id="form-deviate-to"
                              type="time"
                              value={formData.deviateTime.toTime}
                              onChange={e => handleTextChange("deviateTime.toTime", e.target.value)}
                              className={`w-full border rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                                errors.deviateTime?.toTime ? "border-red-400 bg-red-50/20" : "border-slate-200"
                              }`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Purpose <span className="text-red-500">*</span>
                          </label>
                          <div className="flex gap-4">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                              <input
                                id="form-purpose-official"
                                type="radio"
                                name="deviatePurpose"
                                checked={formData.deviateTime.purpose === "Official"}
                                onChange={() => handleTextChange("deviateTime.purpose", "Official")}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              Official
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                              <input
                                id="form-purpose-personal"
                                type="radio"
                                name="deviatePurpose"
                                checked={formData.deviateTime.purpose === "Personal"}
                                onChange={() => handleTextChange("deviateTime.purpose", "Personal")}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              Personal
                            </label>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              id="form-reason"
              rows={2}
              placeholder="Provide a detailed, professional explanation for the leave/deviation..."
              value={formData.reason}
              onChange={e => handleTextChange("reason", e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                errors.reason ? "border-red-400 bg-red-50/20" : "border-slate-200"
              }`}
            />
            {errors.reason && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle size={12} /> {errors.reason}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Employee Signature
            </label>
            <SignaturePad
              id="employee-sig"
              onSave={dataUrl => handleTextChange("employeeSignatureData", dataUrl)}
              onClear={() => handleTextChange("employeeSignatureData", "")}
              savedSignature={formData.employeeSignatureData}
              placeholder="Draw Employee Signature here"
            />
          </div>
        </div>

        {/* SECTION 2: APPROVING AUTHORITIES */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-950 text-xs flex items-center gap-2 uppercase tracking-widest text-indigo-600">
              <span className="w-1 h-3.5 bg-indigo-600 rounded-sm"></span>
              Approving Authority
            </h3>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider">To be filled up by approving authorities</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Chief of Office */}
            <div className="border border-slate-100 rounded p-4 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest border-b border-slate-200/80 pb-1.5">
                Chief of Office Approval
              </h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Name of Chief
                </label>
                <input
                  id="form-chief-name"
                  type="text"
                  placeholder="e.g. Matthew"
                  value={formData.approvals.chiefOfOfficeName}
                  onChange={e => handleTextChange("approvals.chiefOfOfficeName", e.target.value)}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Chief's Digital Signature
                </label>
                <SignaturePad
                  id="chief-sig"
                  onSave={dataUrl => {
                    handleTextChange("approvals.chiefOfOfficeSignatureData", dataUrl);
                    handleTextChange("approvals.chiefOfOfficeSigned", "true");
                    handleTextChange("approvals.chiefOfOfficeApprovedAt", new Date().toISOString());
                  }}
                  onClear={() => {
                    handleTextChange("approvals.chiefOfOfficeSignatureData", "");
                    handleTextChange("approvals.chiefOfOfficeSigned", "false");
                    handleTextChange("approvals.chiefOfOfficeApprovedAt", "");
                  }}
                  savedSignature={formData.approvals.chiefOfOfficeSignatureData}
                  placeholder="Draw Chief's Signature"
                  strokeColor="#c2410c" // reddish ink for approval
                />
              </div>
            </div>

            {/* Municipal Administrator */}
            <div className="border border-slate-100 rounded p-4 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest border-b border-slate-200/80 pb-1.5">
                Municipal Administrator Approval
              </h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Name of Administrator
                </label>
                <input
                  id="form-admin-name"
                  type="text"
                  placeholder="e.g. Luke"
                  value={formData.approvals.municipalAdministratorName}
                  onChange={e => handleTextChange("approvals.municipalAdministratorName", e.target.value)}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Administrator's Digital Signature
                </label>
                <SignaturePad
                  id="admin-sig"
                  onSave={dataUrl => {
                    handleTextChange("approvals.municipalAdministratorSignatureData", dataUrl);
                    handleTextChange("approvals.municipalAdministratorSigned", "true");
                    handleTextChange("approvals.municipalAdministratorApprovedAt", new Date().toISOString());
                  }}
                  onClear={() => {
                    handleTextChange("approvals.municipalAdministratorSignatureData", "");
                    handleTextChange("approvals.municipalAdministratorSigned", "false");
                    handleTextChange("approvals.municipalAdministratorApprovedAt", "");
                  }}
                  savedSignature={formData.approvals.municipalAdministratorSignatureData}
                  placeholder="Draw Administrator Signature"
                  strokeColor="#0369a1" // blue-sky ink
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: OFFICER OF THE DAY */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-950 text-xs flex items-center gap-2 uppercase tracking-widest text-indigo-600">
              <span className="w-1 h-3.5 bg-indigo-600 rounded-sm"></span>
              Officer-of-the-day Records
            </h3>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider">To be filled up by Officer-of-the-day</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Actual Time of Departure
              </label>
              <input
                id="form-actual-departure"
                type="time"
                value={formData.officerOfTheDay.actualDepartureTime}
                onChange={e => handleTextChange("officerOfTheDay.actualDepartureTime", e.target.value)}
                className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Actual Time of Arrival
              </label>
              <input
                id="form-actual-arrival"
                type="time"
                value={formData.officerOfTheDay.actualArrivalTime}
                onChange={e => handleTextChange("officerOfTheDay.actualArrivalTime", e.target.value)}
                className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Officer-of-the-day Name
              </label>
              <input
                id="form-officer-name"
                type="text"
                placeholder="e.g. Mark"
                value={formData.officerOfTheDay.officerName}
                onChange={e => handleTextChange("officerOfTheDay.officerName", e.target.value)}
                className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Officer Signature
              </label>
              <SignaturePad
                id="officer-sig"
                onSave={dataUrl => {
                  handleTextChange("officerOfTheDay.officerSignatureData", dataUrl);
                  handleTextChange("officerOfTheDay.officerSigned", "true");
                  handleTextChange("officerOfTheDay.recordedAt", new Date().toISOString());
                }}
                onClear={() => {
                  handleTextChange("officerOfTheDay.officerSignatureData", "");
                  handleTextChange("officerOfTheDay.officerSigned", "false");
                  handleTextChange("officerOfTheDay.recordedAt", "");
                }}
                savedSignature={formData.officerOfTheDay.officerSignatureData}
                placeholder="Draw Officer Signature"
                strokeColor="#0f766e" // Teal signature ink
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: CERTIFICATE OF APPEARANCE (OPTIONAL FOLD) */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center gap-2.5 bg-slate-50 rounded p-3 border border-slate-200/80">
            <FileCheck className="text-indigo-600" size={20} />
            <div>
              <h3 className="font-bold text-slate-950 text-xs uppercase tracking-widest">
                CERTIFICATE OF APPEARANCE
              </h3>
              <p className="text-[11px] text-slate-500">
                To be filled upon arrival at the site
              </p>
            </div>
          </div>

          <div className="space-y-4 p-4 border border-dashed border-indigo-200 bg-indigo-50/5 rounded">
            <p className="text-xs font-bold text-indigo-900 uppercase tracking-widest mb-2">
              Appearance Details
            </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    To Whom It May Concern (Visitor Name) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="form-cert-visitor-name"
                    type="text"
                    placeholder="Certify Mr./Ms. Name"
                    value={formData.certificateOfAppearance.visitorName}
                    onChange={e => handleTextChange("certificateOfAppearance.visitorName", e.target.value)}
                    className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      errors.certificateOfAppearance?.visitorName ? "border-red-400 bg-red-50/20" : "border-slate-200"
                    }`}
                  />
                  {errors.certificateOfAppearance?.visitorName && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.certificateOfAppearance.visitorName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Appeared in this Office/Barangay <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="form-cert-location"
                    type="text"
                    placeholder="e.g. Barangay Hall / LGU Pagbilao"
                    value={formData.certificateOfAppearance.appearanceLocation}
                    onChange={e => handleTextChange("certificateOfAppearance.appearanceLocation", e.target.value)}
                    className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      errors.certificateOfAppearance?.appearanceLocation ? "border-red-400 bg-red-50/20" : "border-slate-200"
                    }`}
                  />
                  {errors.certificateOfAppearance?.appearanceLocation && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.certificateOfAppearance.appearanceLocation}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Appearance Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="form-cert-date"
                    type="date"
                    value={formData.certificateOfAppearance.appearanceDate}
                    onChange={e => handleTextChange("certificateOfAppearance.appearanceDate", e.target.value)}
                    className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Appearance Time (AM/PM)
                  </label>
                  <input
                    id="form-cert-time"
                    type="text"
                    placeholder="e.g. 10:30 am"
                    value={formData.certificateOfAppearance.appearanceTime}
                    onChange={e => handleTextChange("certificateOfAppearance.appearanceTime", e.target.value)}
                    className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Purpose of Appearance <span className="text-red-500">*</span>
                </label>
                <input
                  id="form-cert-purpose"
                  type="text"
                  placeholder="e.g. Submit documents / General consultation"
                  value={formData.certificateOfAppearance.purpose}
                  onChange={e => handleTextChange("certificateOfAppearance.purpose", e.target.value)}
                  className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    errors.certificateOfAppearance?.purpose ? "border-red-400 bg-red-50/20" : "border-slate-200"
                  }`}
                />
                {errors.certificateOfAppearance?.purpose && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.certificateOfAppearance.purpose}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-indigo-100 pt-3 mt-3">
                <div>
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-2">Signing Officer</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Signee Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="form-cert-signee-name"
                        type="text"
                        placeholder="Luke"
                        value={formData.certificateOfAppearance.signedByName}
                        onChange={e => handleTextChange("certificateOfAppearance.signedByName", e.target.value)}
                        className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Signee Position <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="form-cert-signee-position"
                        type="text"
                        placeholder="e.g. Barangay Captain"
                        value={formData.certificateOfAppearance.signedPosition}
                        onChange={e => handleTextChange("certificateOfAppearance.signedPosition", e.target.value)}
                        className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Signing Date
                      </label>
                      <input
                        id="form-cert-signee-date"
                        type="date"
                        value={formData.certificateOfAppearance.signedDate}
                        onChange={e => handleTextChange("certificateOfAppearance.signedDate", e.target.value)}
                        className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Signee Digital Signature
                  </label>
                  <SignaturePad
                    id="cert-officer-sig"
                    onSave={dataUrl => handleTextChange("certificateOfAppearance.signedSignatureData", dataUrl)}
                    onClear={() => handleTextChange("certificateOfAppearance.signedSignatureData", "")}
                    savedSignature={formData.certificateOfAppearance.signedSignatureData}
                    placeholder="Draw Signee Signature"
                    strokeColor="#4c1d95" // Purple signature ink
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-indigo-100 pt-3 bg-indigo-50/20 p-3 rounded text-xs space-y-2 md:space-y-0">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Agency/Office Name</label>
                  <input
                    id="form-cert-agency-name"
                    type="text"
                    value={formData.certificateOfAppearance.agencyBrgyOffice}
                    onChange={e => handleTextChange("certificateOfAppearance.agencyBrgyOffice", e.target.value)}
                    className="w-full border border-slate-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Agency Address</label>
                  <input
                    id="form-cert-agency-address"
                    type="text"
                    value={formData.certificateOfAppearance.agencyAddress}
                    onChange={e => handleTextChange("certificateOfAppearance.agencyAddress", e.target.value)}
                    className="w-full border border-slate-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Agency Tel No.</label>
                  <input
                    id="form-cert-agency-tel"
                    type="text"
                    value={formData.certificateOfAppearance.agencyTelNo}
                    onChange={e => handleTextChange("certificateOfAppearance.agencyTelNo", e.target.value)}
                    className="w-full border border-slate-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
        </div>

        {/* SUBMIT BUTTONS */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            id="form-cancel-btn"
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-5 py-2 rounded text-sm font-bold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer uppercase tracking-wider"
          >
            Cancel
          </button>
          <button
            id="form-submit-btn"
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto px-6 py-2 rounded text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
          >
            {isSaving ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>SUBMIT</span>
              </>
            ) : saveSuccess ? (
              <>
                <CheckCircle size={16} className="animate-bounce" />
                <span>Saved Successfully!</span>
              </>
            ) : (
              <>
                <Save size={16} />
                <span>SUBMIT</span>
              </>
            )}
          </button>
        </div>

      </form>
    </div>
  );
}
