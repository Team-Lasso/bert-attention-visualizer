import React from "react";
import { AlertCircle } from "lucide-react";

const ErrorMessage: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="flex items-start rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle size={18} className="mr-2 mt-0.5 flex-shrink-0" />
      {message}
    </div>
  ) : null;

export default ErrorMessage;
