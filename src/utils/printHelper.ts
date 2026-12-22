interface DesktopPdfBridgeApi {
  savePdf?: (filename?: string, landscape?: boolean) => void;
  printDialog?: (landscape?: boolean) => void;
}

interface AndroidPrintBridgeApi {
  print?: (jobTitle?: string, landscape?: boolean) => void;
}

export function savePdfDocument(title?: string, landscape = false): void {
  const jobTitle = title || document.title || 'School_Result_Report';
  const desktopBridge = (
    window as unknown as {DesktopPdfBridge?: DesktopPdfBridgeApi}
  ).DesktopPdfBridge;

  if (desktopBridge && typeof desktopBridge.savePdf === 'function') {
    desktopBridge.savePdf(`${jobTitle}.pdf`, landscape);
    return;
  }

  const androidBridge = (
    window as unknown as {AndroidPrint?: AndroidPrintBridgeApi}
  ).AndroidPrint;

  if (androidBridge && typeof androidBridge.print === 'function') {
    androidBridge.print(jobTitle, landscape);
    return;
  }

  window.print();
}

export function printDocument(title?: string, landscape = false): void {
  const jobTitle = title || document.title || 'School_Result_Report';
  const desktopBridge = (
    window as unknown as {DesktopPdfBridge?: DesktopPdfBridgeApi}
  ).DesktopPdfBridge;

  if (desktopBridge && typeof desktopBridge.printDialog === 'function') {
    desktopBridge.printDialog(landscape);
    return;
  }

  const androidBridge = (
    window as unknown as {AndroidPrint?: AndroidPrintBridgeApi}
  ).AndroidPrint;

  if (androidBridge && typeof androidBridge.print === 'function') {
    androidBridge.print(jobTitle, landscape);
    return;
  }

  window.print();
}
