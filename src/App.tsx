/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { PassSlip, PassSlipStatus } from "./types";
import { db, testFirestoreConnection } from "./lib/firebase";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { 
  Plus, 
  FileText, 
  Database, 
  Wifi, 
  WifiOff, 
  Printer, 
  Sparkles,
  Layers,
  ChevronRight,
  Info
} from "lucide-react";
import PassSlipList from "./components/PassSlipList";
import PassSlipForm from "./components/PassSlipForm";
import ReceiptPrintView from "./components/ReceiptPrintView";

export default function App() {
  const [slips, setSlips] = useState<PassSlip[]>([]);
  const [currentView, setCurrentView] = useState<"dashboard" | "form">("dashboard");
  const [activeSlip, setActiveSlip] = useState<PassSlip | null>(null);
  const [printSlip, setPrintSlip] = useState<PassSlip | null>(null);
  const [dbStatus, setDbStatus] = useState<"connecting" | "online" | "offline">("connecting");

  // On mount, establish real-time snapshot sync with Firestore
  useEffect(() => {
    // 1. Run connectivity check
    testFirestoreConnection().then(online => {
      setDbStatus(online ? "online" : "offline");
    });

    // 2. Set up live query snapshot on passSlips collection ordered by creation date
    const slipsRef = collection(db, "passSlips");
    const q = query(slipsRef, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: PassSlip[] = [];
        snapshot.forEach((doc) => {
          list.push({ ...doc.data() } as PassSlip);
        });
        setSlips(list);
        setDbStatus("online");
      },
      (error) => {
        console.error("Firestore onSnapshot error:", error);
        setDbStatus("offline");
      }
    );

    return () => unsubscribe();
  }, []);

  const handleCreateNew = () => {
    setActiveSlip(null);
    setCurrentView("form");
  };

  const handleEditSlip = (slip: PassSlip) => {
    setActiveSlip(slip);
    setCurrentView("form");
  };

  const handleSaved = (savedSlip: PassSlip) => {
    setCurrentView("dashboard");
    setActiveSlip(null);
    setPrintSlip(savedSlip);
  };

  const handleCancelForm = () => {
    setCurrentView("dashboard");
    setActiveSlip(null);
  };

  const handleDeleteLocal = (id: string) => {
    setSlips(prev => prev.filter(s => s.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-16">
      
      {/* PROFESSIONAL LGU HEADER HEADER */}
      <header className="min-h-[4rem] py-2.5 sm:py-0 bg-white border-b border-slate-200 px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto justify-center sm:justify-start">
          <img 
            src="https://raw.githubusercontent.com/251805/etcfile/main/PCCLogo.png" 
            alt="PCC Logo" 
            className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-slate-800 flex items-center gap-2 flex-wrap justify-center sm:justify-start">
              <span>Pass Slip Generator</span>
              <span className="text-indigo-600 font-semibold bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 text-[10px]">ONLINE v2.4</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-6 justify-center sm:justify-end w-full sm:w-auto border-t border-slate-100 pt-2.5 sm:pt-0 sm:border-0">
          <div className="flex items-center gap-3">
            {/* Database status banner */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 text-[10px] sm:text-[11px] border border-slate-200">
              {dbStatus === "connecting" && (
                <>
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-500 animate-ping"></div>
                  <span className="text-amber-600 font-medium font-mono">Syncing...</span>
                </>
              )}
              {dbStatus === "online" && (
                <>
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                  <span className="text-emerald-600 font-bold font-mono">Connected</span>
                </>
              )}
              {dbStatus === "offline" && (
                <>
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-500"></div>
                  <span className="text-red-500 font-bold font-mono">Offline Cache</span>
                </>
              )}
            </div>

            {currentView === "dashboard" && (
              <button
                id="header-create-new-btn"
                onClick={handleCreateNew}
                className="px-3.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] sm:text-xs uppercase tracking-wider rounded shadow-md flex items-center gap-1 transition-all cursor-pointer"
              >
                <Plus size={13} /> New Slip
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* VIEW ROUTER */}
        {currentView === "dashboard" ? (
          <div className="space-y-6">
            
            {/* SLIPS TABLE CONTAINER */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider flex items-center gap-1.5">
                    <Layers size={16} className="text-indigo-600" />
                    Pass Slip Logs
                  </h3>
                  <p className="text-xs text-slate-500">
                    Real-time out-of-office REQUEST
                  </p>
                </div>
              </div>

              <PassSlipList
                slips={slips}
                onSelectSlip={handleEditSlip}
                onPrintSlip={(slip) => setPrintSlip(slip)}
                onCreateNew={handleCreateNew}
                onDeleteSlip={handleDeleteLocal}
              />
            </div>

          </div>
        ) : (
          <div className="space-y-4">
            {/* BACK BAR */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="hover:underline cursor-pointer" onClick={() => setCurrentView("dashboard")}>Dashboard</span>
              <ChevronRight size={10} />
              <span className="text-slate-800 font-semibold">Pass Slip Form workspace</span>
            </div>

            <PassSlipForm
              initialSlip={activeSlip}
              onSaved={handleSaved}
              onCancel={handleCancelForm}
            />
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="text-center text-slate-400 text-[11px] mt-16 max-w-7xl mx-auto px-4">
        <p>&copy; {new Date().getFullYear()} LGU Pagbilao, Province of Quezon. All rights reserved.</p>
        <p className="mt-1 text-slate-500">THIS IS A BETA VERSION &amp; THIS IS A BETA VERSION</p>
      </footer>

      {/* PRINT VIEW MODAL */}
      {printSlip && (
        <ReceiptPrintView
          slip={printSlip}
          onClose={() => setPrintSlip(null)}
        />
      )}

    </div>
  );
}
