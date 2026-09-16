export interface FieldError {
  field: string;
  message: string;
}

export class TransferRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors: FieldError[] = []
  ) {
    super(message);
    this.name = 'TransferRequestError';
  }
}
