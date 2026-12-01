interface Issue {
    message: string;
}
interface ValidationError {
    issues?: Issue[];
}
export declare const formatValidationError: (errors: ValidationError | null | undefined) => string;
export {};
