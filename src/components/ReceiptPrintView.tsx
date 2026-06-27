import React, { useRef, useState } from "react";
import { PassSlip } from "../types";
import { 
  Printer, 
  X, 
  Download, 
  ShieldCheck, 
  Smartphone, 
  Laptop, 
  HelpCircle, 
  ChevronDown, 
  ChevronUp,
  Bluetooth,
  Wifi,
  Cpu,
  FileDown,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from "lucide-react";

interface ReceiptPrintViewProps {
  slip: PassSlip;
  onClose: () => void;
}

export default function ReceiptPrintView({ slip, onClose }: ReceiptPrintViewProps) {
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<"system" | "android">("system");
  
  // Bluetooth Printer states
  const [btState, setBtState] = useState<"idle" | "connecting" | "printing" | "success" | "error">("idle");
  const [btError, setBtError] = useState("");
  const [connectedDeviceName, setConnectedDeviceName] = useState("");

  // Wi-Fi Printer states
  const [wifiState, setWifiState] = useState<"idle" | "connecting" | "printing" | "success" | "error">("idle");
  const [wifiIP, setWifiIP] = useState("192.168.1.100");
  const [wifiPort, setWifiPort] = useState("9100");
  const [wifiError, setWifiError] = useState("");

  const handlePrint = () => {
    // We trigger the print dialog. Since we have @media print styles in our app,
    // the system will print ONLY the slip.
    window.print();
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return "-----";
    const [hrs, mins] = timeStr.split(":");
    const h = parseInt(hrs, 10);
    const ampm = h >= 12 ? "PM" : "AM";
    const displayHr = h % 12 || 12;
    return `${displayHr}:${mins} ${ampm}`;
  };

  // Compile individual fields to professional ESC/POS 80mm command bytes
  const buildEscPos = (): Uint8Array => {
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [];

    const addBytes = (bytes: number[]) => {
      parts.push(new Uint8Array(bytes));
    };

    const addLine = (text: string = "") => {
      parts.push(encoder.encode(text + "\n"));
    };

    // 1. Initialize printer
    addBytes([0x1B, 0x40]);

    // 2. Center Align and Print Header
    addBytes([0x1B, 0x61, 0x01]); // Center Alignment
    addBytes([0x1B, 0x45, 0x01]); // Bold font ON
    addLine("MUNICIPALITY OF PAGBILAO");
    addBytes([0x1B, 0x45, 0x00]); // Bold font OFF
    addLine("PROVINCE OF QUEZON, PHILIPPINES");
    addLine();
    
    addBytes([0x1B, 0x45, 0x01]); // Bold ON
    addBytes([0x1B, 0x21, 0x10]); // Double height text
    addLine("INDIVIDUAL PASS / TIME");
    addLine("ADJUSTMENT SLIP");
    addBytes([0x1B, 0x21, 0x00]); // Reset text size
    addBytes([0x1B, 0x45, 0x00]); // Bold OFF
    addLine();

    addBytes([0x1B, 0x45, 0x01]); // Bold ON
    addLine(`CONTROL NO. ${slip.controlNo}`);
    addBytes([0x1B, 0x45, 0x00]); // Bold OFF
    addLine("------------------------------------------------"); // 48-character horizontal divider for 80mm

    // 3. Left Align & Meta Info
    addBytes([0x1B, 0x61, 0x00]); // Left Alignment
    addLine(`DATE:     ${formatDate(slip.date).toUpperCase()}`);
    addLine(`EMPLOYEE: ${slip.employeeName.toUpperCase()}`);
    addLine("------------------------------------------------");

    // 4. Request Specifications
    addBytes([0x1B, 0x45, 0x01]); // Bold ON
    addLine("PERMISSION REQUESTED TO:");
    addBytes([0x1B, 0x45, 0x00]); // Bold OFF
    
    if (slip.requestType === "leave_premises") {
      addLine("  LEAVE THE OFFICE PREMISES");
      addLine(`  DEPARTURE TIME: ${formatTime(slip.leavePremises.intendedDepartureTime)}`);
      addLine(`  RETURN TIME:    ${formatTime(slip.leavePremises.intendedArrivalTime)}`);
    } else {
      addLine("  DEVIATE FIXED TIME ARRIVAL");
      addLine(`  FROM TIME:      ${formatTime(slip.deviateTime.fromTime)}`);
      addLine(`  TO TIME:        ${formatTime(slip.deviateTime.toTime)}`);
      addLine(`  PURPOSE:        ${slip.deviateTime.purpose.toUpperCase()}`);
    }
    addLine();
    addLine("REASON:");
    addLine(`  ${slip.reason}`);
    addLine("------------------------------------------------");

    // 5. Approving Authorities
    addBytes([0x1B, 0x45, 0x01]); // Bold ON
    addLine("APPROVING AUTHORITIES:");
    addBytes([0x1B, 0x45, 0x00]); // Bold OFF
    
    addLine(`  Chief of Office: [ ${slip.approvals.chiefOfOfficeSignatureData ? "SIGNED" : "PENDING"} ]`);
    addLine(`  Name: ${slip.approvals.chiefOfOfficeName || "CHIEF OF OFFICE"}`);
    addLine();
    addLine(`  Municipal Admin: [ ${slip.approvals.municipalAdministratorSignatureData ? "SIGNED" : "PENDING"} ]`);
    addLine(`  Name: ${slip.approvals.municipalAdministratorName || "MUN. ADMINISTRATOR"}`);
    addLine("------------------------------------------------");

    // 6. Officer of the Day Records
    addBytes([0x1B, 0x45, 0x01]); // Bold ON
    addLine("OFFICER-OF-THE-DAY RECORDS:");
    addBytes([0x1B, 0x45, 0x00]); // Bold OFF
    addLine(`  ACTUAL DEP: ${formatTime(slip.officerOfTheDay.actualDepartureTime)}`);
    addLine(`  ACTUAL ARR: ${formatTime(slip.officerOfTheDay.actualArrivalTime)}`);
    if (slip.officerOfTheDay.officerName) {
      addLine(`  Officer:    ${slip.officerOfTheDay.officerName.toUpperCase()}`);
    }
    addLine("------------------------------------------------");

    // 7. Certificate of Appearance
    if (slip.certificateOfAppearance && slip.certificateOfAppearance.visitorName) {
      addBytes([0x1B, 0x61, 0x01]); // Center
      addBytes([0x1B, 0x45, 0x01]); // Bold ON
      addLine("CERTIFICATE OF APPEARANCE");
      addBytes([0x1B, 0x45, 0x00]); // Bold OFF
      addBytes([0x1B, 0x61, 0x00]); // Left
      addLine(`  This certifies that Mr./Ms. ${slip.certificateOfAppearance.visitorName.toUpperCase()}`);
      addLine(`  appeared in ${slip.certificateOfAppearance.appearanceLocation.toUpperCase()}`);
      addLine(`  on ${formatDate(slip.certificateOfAppearance.appearanceDate).toUpperCase()} at ${slip.certificateOfAppearance.appearanceTime || "---"}.`);
      addLine(`  Purpose: ${slip.certificateOfAppearance.purpose.toUpperCase()}`);
      addLine(`  Signed By: ${slip.certificateOfAppearance.signedByName.toUpperCase()}`);
      addLine(`  Office: ${slip.certificateOfAppearance.agencyBrgyOffice.toUpperCase()}`);
      addLine("------------------------------------------------");
    }

    // 8. Footer Section
    addBytes([0x1B, 0x61, 0x01]); // Center Alignment
    addLine("SECURED DIGITAL RECORD");
    addLine(`ID: ${slip.id.slice(0, 8).toUpperCase()}-${slip.controlNo}`);
    addLine(`Printed: ${new Date().toLocaleString()}`);
    addLine();
    addLine();
    addLine();

    // 9. Cut Command (ESC/POS Paper Feed & Partial Cut)
    addBytes([0x1D, 0x56, 0x41, 0x03]); // GS V A 3

    // Concatenate all Uint8Arrays into one
    const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (const part of parts) {
      result.set(part, offset);
      offset += part.length;
    }
    return result;
  };

  // Direct Bluetooth Print via Web Bluetooth GATT service
  const handleBluetoothPrint = async () => {
    setBtState("connecting");
    setBtError("");
    setConnectedDeviceName("");
    
    try {
      const nav = navigator as any;
      if (!nav.bluetooth) {
        throw new Error(
          "Web Bluetooth is not supported on this browser or platform. " +
          "Please use Chrome, Edge, or Opera on Android or PC. " +
          "iOS browsers do not support Web Bluetooth by default; please use the Android RawBT driver or Download ESC/POS Binary."
        );
      }

      // Standard primary 16-bit UUIDs for Bluetooth thermal POS printers
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          "000018f0-0000-1000-8000-00805f9b34fb", // Standard ESC/POS Print service
          "00001101-0000-1000-8000-00805f9b34fb", // Serial Port Profile (SPP)
          "0000e7e1-0000-1000-8000-00805f9b34fb"  // Custom ESC/POS
        ]
      });

      setConnectedDeviceName(device.name || "Bluetooth Thermal Printer");
      setBtState("printing");

      const server = await device.gatt.connect();
      
      // Attempt to locate print services
      let service;
      try {
        service = await server.getPrimaryService("000018f0-0000-1000-8000-00805f9b34fb");
      } catch (e) {
        try {
          service = await server.getPrimaryService("00001101-0000-1000-8000-00805f9b34fb");
        } catch (e2) {
          try {
            service = await server.getPrimaryService("0000e7e1-0000-1000-8000-00805f9b34fb");
          } catch (e3) {
            // Find any primary service
            const services = await server.getPrimaryServices();
            if (services && services.length > 0) {
              service = services[0];
            } else {
              throw new Error("No primary GATT print service discovered on device.");
            }
          }
        }
      }

      const characteristics = await service.getCharacteristics();
      // Locate standard write or writeWithoutResponse characteristic
      const writeChar = characteristics.find(
        (c: any) => c.properties.write || c.properties.writeWithoutResponse
      );

      if (!writeChar) {
        throw new Error("No writable characteristics discovered on the paired printer.");
      }

      const escPosBytes = buildEscPos();

      // Write in chunks of 128 bytes to prevent printer hardware buffer overflow
      const chunkSize = 128;
      for (let i = 0; i < escPosBytes.length; i += chunkSize) {
        const chunk = escPosBytes.slice(i, i + chunkSize);
        if (writeChar.properties.writeWithoutResponse) {
          await writeChar.writeValueWithoutResponse(chunk);
        } else {
          await writeChar.writeValueWithResponse(chunk);
        }
      }

      setBtState("success");
      setTimeout(() => setBtState("idle"), 4000);
    } catch (err: any) {
      console.error(err);
      setBtState("error");
      setBtError(err.message || "Failed to pair, connect or print via Bluetooth.");
    }
  };

  // Direct Wi-Fi / LAN print over WebSockets
  const handleWifiPrint = async () => {
    setWifiState("connecting");
    setWifiError("");

    try {
      if (!wifiIP) {
        throw new Error("Please specify a valid printer IP address.");
      }

      // Attempt standard WebSocket raw print socket
      // Some Wi-Fi / Ethernet adapters support WebSocket gateways directly on port 9100 or 80.
      const wsUrl = `ws://${wifiIP}:${wifiPort || "9100"}`;
      setWifiState("printing");

      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";

      const timeout = setTimeout(() => {
        ws.close();
        setWifiState("error");
        setWifiError("Connection timed out. Ensure the Wi-Fi printer is online and WebSocket printing is enabled.");
      }, 5000);

      ws.onopen = () => {
        clearTimeout(timeout);
        const escPosBytes = buildEscPos();
        ws.send(escPosBytes);
        ws.close();
        setWifiState("success");
        setTimeout(() => setWifiState("idle"), 4000);
      };

      ws.onerror = (e) => {
        clearTimeout(timeout);
        ws.close();
        throw new Error("Connection failed. Standard browsers cannot initiate raw TCP packets directly. Please use the mobile system print dialogue, Android RawBT driver or export binary.");
      };
    } catch (err: any) {
      console.error(err);
      setWifiState("error");
      setWifiError(err.message || "Failed to print to network IP printer.");
    }
  };

  // Android RawBT driver direct integration (Zero setup required)
  const handleAndroidRawBT = () => {
    try {
      const escPosBytes = buildEscPos();
      
      // Construct Base64 raw command array
      let binary = "";
      const len = escPosBytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(escPosBytes[i]);
      }
      const base64 = window.btoa(binary);
      
      // Relocate browser context to RawBT intent protocol
      window.location.href = `rawbt:base64,${base64}`;
    } catch (err: any) {
      alert("Failed to build RawBT intent: " + err.message);
    }
  };

  // Export raw thermal commands binary file
  const handleDownloadBinary = () => {
    try {
      const escPosBytes = buildEscPos();
      const blob = new Blob([escPosBytes], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `slip-${slip.controlNo}-thermal.bin`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert("Failed to build ESC/POS file: " + err.message);
    }
  };

  return (
    <div id="receipt-print-modal" className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fadeIn">
      {/* Container holding controls and the preview */}
      <div className="bg-slate-900 rounded-md max-w-lg w-full max-h-[95vh] sm:max-h-[90vh] overflow-hidden shadow-2xl border border-slate-800 flex flex-col my-4">
        
        {/* Combined Controls Bar & Print Console (Action B + Action A) */}
        <div className="bg-slate-950 border-b border-slate-800 flex flex-col text-white">

          {/* Wireless Printer Connection Console (Action A) */}
          <div className="w-full">
            <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
              <span className="font-extrabold text-[10px] text-white uppercase tracking-wider flex items-center gap-1.5">
                <Cpu size={14} className="text-indigo-400" />
                <span>Thermal Print Console</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  id="btn-close-print-modal"
                  onClick={onClose}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer text-[10px] font-bold uppercase tracking-wider"
                  title="Exit Preview"
                >
                  Exit
                </button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="grid grid-cols-2 border-b border-slate-900 text-center text-[8px] sm:text-[9px] font-bold text-slate-400 bg-slate-950">
              <button 
                onClick={() => setActiveTab("system")}
                className={`py-2 transition-all cursor-pointer ${activeTab === "system" ? "text-indigo-400 border-b-2 border-indigo-500 bg-slate-900 font-extrabold" : "border-b border-transparent hover:text-white"}`}
                title="System PDF / AirPrint"
              >
                Standard Print
              </button>
              <button 
                onClick={() => setActiveTab("android")}
                className={`py-2 transition-all cursor-pointer ${activeTab === "android" ? "text-indigo-400 border-b-2 border-indigo-500 bg-slate-900 font-extrabold" : "border-b border-transparent hover:text-white"}`}
                title="Android RawBT App Connection"
              >
                BT Printer
              </button>
            </div>

            {/* Tab content */}
            <div className="p-3 space-y-2 text-xs text-slate-300">
              {activeTab === "system" && (
                <div className="space-y-2 animate-fadeIn">
                  <button
                    onClick={handlePrint}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer uppercase tracking-wider shadow-md"
                  >
                    <Printer size={13} />
                    <span>Standard Print</span>
                  </button>
                </div>
              )}

              {activeTab === "android" && (
                <div className="space-y-2 animate-fadeIn">
                  <button
                    onClick={handleAndroidRawBT}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer uppercase tracking-wider shadow-md"
                  >
                    <Smartphone size={13} />
                    <span>BT Print</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Outer Scroll Area with horizontal auto-scrolling fallback for very small viewports */}
        <div className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-800/50 flex flex-col items-center gap-4 sm:gap-6 w-full">
          <div className="w-full overflow-x-auto flex justify-center py-1">
            {/* Printable Thermal Receipt Card */}
            <div 
              id="thermal-receipt-area"
              ref={printAreaRef}
              className="bg-white text-black p-4 sm:p-6 shadow-xl border border-slate-300 w-[80mm] min-h-[120mm] sm:min-h-[140mm] h-fit flex-shrink-0 font-mono text-[10px] sm:text-xs relative select-none leading-relaxed flex flex-col gap-1"
              style={{
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)",
                color: "#000000",
                backgroundColor: "#ffffff",
              }}
            >
              {/* Header section */}
              <div className="text-center space-y-1 flex flex-col items-center">
                <img 
                  src="https://raw.githubusercontent.com/251805/etcfile/main/PCCLogo.png" 
                  alt="PCC Logo" 
                  className="w-16 h-16 object-contain mb-1"
                  referrerPolicy="no-referrer"
                />
                <div className="text-[10px] font-bold tracking-widest text-slate-600 uppercase">MUNICIPALITY OF PAGBILAO</div>
                <div className="text-[9px] text-slate-500">PROVINCE OF QUEZON, PHILIPPINES</div>
                <div className="font-bold text-sm uppercase tracking-tight leading-tight mt-1">INDIVIDUAL PASS / TIME ADJUSTMENT SLIP</div>
                <div className="text-[10px] border-y border-dashed border-black py-1 mt-1 font-bold w-full">
                CONTROL NO. {slip.controlNo}
              </div>
            </div>

            {/* Date and metadata */}
            <div className="mt-3 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>DATE:</span>
                <span className="font-bold">{formatDate(slip.date)}</span>
              </div>
              <div className="flex justify-between">
                <span>EMPLOYEE:</span>
                <span className="font-bold text-right">{slip.employeeName.toUpperCase()}</span>
              </div>
            </div>

            <div className="my-2 border-t border-dashed border-black"></div>

            {/* Request Type and specifics */}
            <div className="space-y-2 text-[11px]">
              <div className="font-bold uppercase text-[10px] tracking-wider text-slate-700">PERMISSION REQUESTED TO:</div>
              
              {slip.requestType === "leave_premises" ? (
                <div className="pl-2 border-l-2 border-black space-y-1">
                  <div className="font-bold text-[10px]">LEAVE THE OFFICE PREMISES</div>
                  <div className="flex justify-between">
                    <span>DEP. TIME:</span>
                    <span className="font-bold">{formatTime(slip.leavePremises.intendedDepartureTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ARR. TIME:</span>
                    <span className="font-bold">{formatTime(slip.leavePremises.intendedArrivalTime)}</span>
                  </div>
                </div>
              ) : (
                <div className="pl-2 border-l-2 border-black space-y-1">
                  <div className="font-bold text-[10px]">DEVIATE FIXED TIME ARRIVAL</div>
                  <div className="flex justify-between">
                    <span>FROM TIME:</span>
                    <span className="font-bold">{formatTime(slip.deviateTime.fromTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>TO TIME:</span>
                    <span className="font-bold">{formatTime(slip.deviateTime.toTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>PURPOSE:</span>
                    <span className="font-bold uppercase">{slip.deviateTime.purpose}</span>
                  </div>
                </div>
              )}

              <div className="mt-2">
                <span className="font-bold text-[10px] block">REASON:</span>
                <p className="pl-2 text-[11px] italic leading-snug whitespace-pre-wrap">{slip.reason}</p>
              </div>

              {/* Employee Signature Stamp */}
              {slip.employeeSignatureData && (
                <div className="flex flex-col items-center mt-3 pt-2 border-t border-dotted border-slate-300">
                  <img 
                    src={slip.employeeSignatureData} 
                    alt="Employee signature" 
                    className="h-10 object-contain max-w-[50mm] filter contrast-200 grayscale"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-[9px] text-slate-500 text-center uppercase border-t border-black w-2/3 mt-0.5">
                    EMPLOYEE SIGNATURE
                  </div>
                </div>
              )}
            </div>

            <div className="my-3 border-t-2 border-dashed border-black"></div>

            {/* Approvals Section */}
            <div className="space-y-3 text-[11px]">
              <div className="font-bold text-[10px] tracking-wider text-slate-700">APPROVING AUTHORITIES:</div>
              
              <div className="grid grid-cols-2 gap-2 text-center">
                {/* Chief of Office */}
                <div className="flex flex-col items-center justify-end min-h-[45px]">
                  {slip.approvals.chiefOfOfficeSignatureData ? (
                    <img 
                      src={slip.approvals.chiefOfOfficeSignatureData} 
                      alt="Chief signature" 
                      className="h-8 object-contain max-w-[35mm] filter contrast-200 grayscale"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="h-6 text-[8px] text-slate-400 italic flex items-center justify-center">Pending Sign</div>
                  )}
                  <span className="font-bold text-[9px] border-t border-black w-full pt-0.5 mt-0.5 uppercase">
                    {slip.approvals.chiefOfOfficeName || "CHIEF OF OFFICE"}
                  </span>
                  <span className="text-[8px] text-slate-500">Chief of Office</span>
                </div>

                {/* Municipal Administrator */}
                <div className="flex flex-col items-center justify-end min-h-[45px]">
                  {slip.approvals.municipalAdministratorSignatureData ? (
                    <img 
                      src={slip.approvals.municipalAdministratorSignatureData} 
                      alt="Admin signature" 
                      className="h-8 object-contain max-w-[35mm] filter contrast-200 grayscale"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="h-6 text-[8px] text-slate-400 italic flex items-center justify-center">Pending Sign</div>
                  )}
                  <span className="font-bold text-[9px] border-t border-black w-full pt-0.5 mt-0.5 uppercase text-wrap">
                    {slip.approvals.municipalAdministratorName || "MUN. ADMINISTRATOR"}
                  </span>
                  <span className="text-[8px] text-slate-500">Municipal Admin</span>
                </div>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-black"></div>

            {/* Officer of the day */}
            <div className="space-y-1.5 text-[11px]">
              <div className="font-bold text-[10px] tracking-wider text-slate-700">OFFICER-OF-THE-DAY RECORDS:</div>
              
              <div className="flex justify-between">
                <span>ACTUAL DEPARTURE:</span>
                <span className="font-bold">{formatTime(slip.officerOfTheDay.actualDepartureTime)}</span>
              </div>
              <div className="flex justify-between">
                <span>ACTUAL ARRIVAL:</span>
                <span className="font-bold">{formatTime(slip.officerOfTheDay.actualArrivalTime)}</span>
              </div>

              {slip.officerOfTheDay.officerName && (
                <div className="flex flex-col items-center mt-3">
                  {slip.officerOfTheDay.officerSignatureData && (
                    <img 
                      src={slip.officerOfTheDay.officerSignatureData} 
                      alt="Officer signature" 
                      className="h-8 object-contain max-w-[45mm] filter contrast-200 grayscale"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="font-bold text-[9px] border-t border-black w-2/3 pt-0.5 text-center uppercase">
                    {slip.officerOfTheDay.officerName}
                  </span>
                  <span className="text-[8px] text-slate-500">Officer-of-the-day</span>
                </div>
              )}
            </div>

            {/* Certificate of Appearance (Only if enabled or filled out) */}
            {slip.certificateOfAppearanceEnabled && (
              <>
                <div className="my-3 border-t-2 border-dashed border-black"></div>
                <div className="space-y-2 text-[11px]">
                  <div className="font-bold text-[10px] text-center border border-black py-0.5 uppercase tracking-wider">
                    CERTIFICATE OF APPEARANCE
                  </div>
                  
                  <p className="text-[10px] text-justify leading-relaxed mt-1">
                    TO WHOM IT MAY CONCERN:<br />
                    This is to certify that Mr./Ms. <strong className="uppercase">{slip.certificateOfAppearance.visitorName || "____________________"}</strong> of LGU Pagbilao appeared in this Office/Barangay <strong className="uppercase">{slip.certificateOfAppearance.appearanceLocation || "____________________"}</strong> on <strong>{slip.certificateOfAppearance.appearanceDate ? formatDate(slip.certificateOfAppearance.appearanceDate) : "____________________"}</strong> at <strong>{slip.certificateOfAppearance.appearanceTime || "____________________"}</strong>.
                  </p>
                  
                  <div className="mt-1">
                    <span className="font-bold text-[9px]">PURPOSE:</span>
                    <span className="pl-1 text-[10px] uppercase italic">{slip.certificateOfAppearance.purpose || "______________________________________________________"}</span>
                  </div>

                  <div className="flex flex-col items-center mt-4">
                    {slip.certificateOfAppearance.signedSignatureData && (
                      <img 
                        src={slip.certificateOfAppearance.signedSignatureData} 
                        alt="Cert officer signature" 
                        className="h-8 object-contain max-w-[45mm] filter contrast-200 grayscale"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <span className="font-bold text-[9px] border-t border-black w-2/3 pt-0.5 text-center uppercase">
                      {slip.certificateOfAppearance.signedByName || "____________________"}
                    </span>
                    <span className="text-[8px] text-slate-500 uppercase">{slip.certificateOfAppearance.signedPosition || "____________________"}</span>
                    <span className="text-[7px] text-slate-400 mt-0.5">DATE: {slip.certificateOfAppearance.signedDate ? formatDate(slip.certificateOfAppearance.signedDate) : "____________________"}</span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-dotted border-black text-[8px] text-center text-slate-500 space-y-0.5">
                    {slip.certificateOfAppearance.agencyBrgyOffice && (
                      <div className="font-bold">{slip.certificateOfAppearance.agencyBrgyOffice.toUpperCase()}</div>
                    )}
                    {slip.certificateOfAppearance.agencyAddress && (
                      <div>{slip.certificateOfAppearance.agencyAddress}</div>
                    )}
                    {slip.certificateOfAppearance.agencyTelNo && (
                      <div>Tel: {slip.certificateOfAppearance.agencyTelNo}</div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="my-3 border-t border-dashed border-black"></div>

            {/* Footer with timestamp and authenticity */}
            <div className="text-center space-y-1 text-[8px] text-slate-500 mt-auto">
              <div className="flex items-center justify-center gap-1">
                <ShieldCheck size={9} className="text-emerald-600" />
                <span>SECURED DIGITAL RECORD</span>
              </div>
              <div>ID: {slip.id.slice(0, 8).toUpperCase()}-{slip.controlNo}</div>
              <div>Printed: {new Date().toLocaleString()}</div>
            </div>
          </div>
        </div>
        </div>

        <div className="px-6 py-3 bg-slate-900 border-t border-slate-700 text-xs text-slate-400 text-center">
          Format optimized for 80mm width thermal printers.
        </div>
      </div>
    </div>
  );
}
