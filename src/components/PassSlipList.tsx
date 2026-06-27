/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { PassSlip, PassSlipStatus } from "../types";
import { 
  Search, 
  Printer, 
  Edit, 
  Trash2, 
  Calendar, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  User, 
  Clock3
} from "lucide-react";
import { doc, deleteDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

interface PassSlipListProps {
  slips: PassSlip[];
  onSelectSlip: (slip: PassSlip) => void;
  onPrintSlip: (slip: PassSlip) => void;
  onCreateNew: () => void;
  onDeleteSlip: (id: string) => void;
}

export default function PassSlipList({
  slips,
  onSelectSlip,
  onPrintSlip,
  onCreateNew,
  onDeleteSlip
}: PassSlipListProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this pass slip record permanently? This cannot be undone.")) {
      try {
        await deleteDoc(doc(db, "passSlips", id));
        onDeleteSlip(id);
      } catch (err) {
        console.error("Error deleting slip:", err);
        alert("Failed to delete. Check your Firestore connection.");
      }
    }
  };

  const filteredSlips = slips.filter(slip => {
    const matchesSearch = 
      slip.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      slip.controlNo.includes(searchTerm);
    
    return matchesSearch;
  });

  const getStatusStyle = (status: PassSlipStatus) => {
    switch (status) {
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "approved":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "completed":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "rejected":
        return "bg-red-50 text-red-700 border-red-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const getStatusIcon = (status: PassSlipStatus) => {
    switch (status) {
      case "pending":
        return <Clock size={12} className="text-amber-500 animate-pulse" />;
      case "approved":
        return <CheckCircle size={12} className="text-blue-500" />;
      case "completed":
        return <CheckCircle size={12} className="text-emerald-500" />;
      case "rejected":
        return <AlertTriangle size={12} className="text-red-500" />;
    }
  };

  return (
    <div id="pass-slip-list-container" className="space-y-6">
      
      {/* FILTER AND SEARCH CONTROLS */}
      <div className="bg-white p-4 rounded-md border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            id="list-search-input"
            type="text"
            placeholder="Search Employee or Control No..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono"
          />
        </div>
      </div>

      {/* DATA SLIPS GRID/LIST */}
      <div className="bg-white border border-slate-200 rounded-md shadow-sm overflow-hidden">
        {filteredSlips.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="bg-slate-50 w-12 h-12 rounded-full flex items-center justify-center text-slate-400 mx-auto mb-3">
              <Search size={20} />
            </div>
            <p className="font-semibold text-slate-800 text-sm">No pass slips found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              Try adjusting your search keywords, clearing status filters, or create a brand new slip.
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                    <th className="px-6 py-3">Control No.</th>
                    <th className="px-6 py-3">Employee Name</th>
                    <th className="px-6 py-3">Request Date</th>
                    <th className="px-6 py-3">Type &amp; Purpose</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredSlips.map(slip => (
                    <tr 
                      key={slip.id} 
                      className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                      onClick={() => onSelectSlip(slip)}
                    >
                      {/* Control No */}
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">
                        #{slip.controlNo}
                      </td>

                      {/* Employee Name */}
                      <td className="px-6 py-4 font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px]">
                            <User size={10} />
                          </div>
                          <span>{slip.employeeName}</span>
                        </div>
                      </td>

                      {/* Request Date */}
                      <td className="px-6 py-4 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={12} className="text-slate-400" />
                          <span>{slip.date}</span>
                        </div>
                      </td>

                      {/* Type and Purpose */}
                      <td className="px-6 py-4">
                        {slip.requestType === "leave_premises" ? (
                          <div className="space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-medium text-[10px] border border-amber-100">
                              Leave Premises
                            </span>
                            <div className="flex items-center gap-1 text-[10px] text-slate-500">
                              <Clock3 size={10} />
                              <span>Out: {slip.leavePremises.intendedDepartureTime || "---"}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 font-medium text-[10px] border border-purple-100">
                              Time Deviation
                            </span>
                            <div className="flex items-center gap-1 text-[10px] text-slate-500">
                              <span>{slip.deviateTime.purpose} purpose</span>
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Actions Column */}
                      <td className="px-6 py-4 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            id={`btn-list-print-${slip.id}`}
                            onClick={() => onPrintSlip(slip)}
                            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors cursor-pointer"
                            title="Print POS Receipt"
                          >
                            <Printer size={13} />
                          </button>
                          <button
                            id={`btn-list-edit-${slip.id}`}
                            onClick={() => onSelectSlip(slip)}
                            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors cursor-pointer"
                            title="View / Edit details"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            id={`btn-list-delete-${slip.id}`}
                            onClick={(e) => handleDelete(slip.id, e)}
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                            title="Delete Permanent"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="block md:hidden divide-y divide-slate-100">
              {filteredSlips.map(slip => (
                <div 
                  key={slip.id} 
                  className="p-4 hover:bg-slate-50/60 transition-colors flex flex-col gap-3 cursor-pointer"
                  onClick={() => onSelectSlip(slip)}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      #{slip.controlNo}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-bold text-slate-900 text-xs flex items-center gap-2">
                      <User size={12} className="text-slate-400" />
                      {slip.employeeName}
                    </h4>
                    <p className="text-[10px] text-slate-500 flex items-center gap-2 font-mono">
                      <Calendar size={11} className="text-slate-400" />
                      {slip.date}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      {slip.requestType === "leave_premises" ? (
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold text-[9px] border border-amber-100 uppercase tracking-wider">
                            Leave Premises
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Out: {slip.leavePremises.intendedDepartureTime || "---"}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 font-bold text-[9px] border border-purple-100 uppercase tracking-wider">
                            Time Deviation
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {slip.deviateTime.purpose}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100" onClick={e => e.stopPropagation()}>
                    <button
                      id={`btn-list-print-mob-${slip.id}`}
                      onClick={() => onPrintSlip(slip)}
                      className="py-1.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold text-[10px] sm:text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      title="Print POS Receipt"
                    >
                      <Printer size={11} />
                      <span>Print</span>
                    </button>
                    <button
                      id={`btn-list-edit-mob-${slip.id}`}
                      onClick={() => onSelectSlip(slip)}
                      className="py-1.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold text-[10px] sm:text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      title="View / Edit details"
                    >
                      <Edit size={11} />
                      <span>Edit</span>
                    </button>
                    <button
                      id={`btn-list-delete-mob-${slip.id}`}
                      onClick={(e) => handleDelete(slip.id, e)}
                      className="py-1.5 rounded bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[10px] sm:text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      title="Delete Permanent"
                    >
                      <Trash2 size={11} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
