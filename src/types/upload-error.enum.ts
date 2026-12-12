export enum UploadError {
  VirusDetected = '422-001',
  VirusScannerUnavailable = '503-001',
  FileTooLarge = '413-001',
  InternalUploadError = '500-001',
}
