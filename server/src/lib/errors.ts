export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const BadRequest = (message = 'درخواست نامعتبر است', details?: unknown) =>
  new AppError(400, 'BAD_REQUEST', message, details);

export const Unauthorized = (message = 'احراز هویت لازم است') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const Forbidden = (message = 'شما به این بخش دسترسی ندارید') =>
  new AppError(403, 'FORBIDDEN', message);

export const NotFound = (message = 'موردی یافت نشد') => new AppError(404, 'NOT_FOUND', message);

export const Conflict = (message = 'این مورد از قبل وجود دارد', details?: unknown) =>
  new AppError(409, 'CONFLICT', message, details);
