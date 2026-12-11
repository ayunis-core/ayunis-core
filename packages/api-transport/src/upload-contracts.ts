export interface UploadSession {
  readonly id: string;
  readonly expiresAt?: string;
  readonly multipart: boolean;
  readonly partSizeBytes: number;
}

export interface UploadSignRequestBody {
  readonly method: 'PUT' | 'POST' | 'GET' | 'DELETE';
  readonly uploadId?: string;
  readonly partNumber?: number;
}

export interface SignedUploadUrl {
  readonly url: string;
}
