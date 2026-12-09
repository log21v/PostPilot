import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";

export interface FieldBaseProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

export interface FieldInputProps extends FieldBaseProps {
  as?: "input";
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, "id">;
  textareaProps?: never;
  children?: never;
}

export interface FieldTextareaProps extends FieldBaseProps {
  as: "textarea";
  textareaProps?: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">;
  inputProps?: never;
  children?: never;
}

export interface FieldCustomProps extends FieldBaseProps {
  as?: undefined;
  children: ReactNode;
  inputProps?: never;
  textareaProps?: never;
}

export type FieldProps = FieldInputProps | FieldTextareaProps | FieldCustomProps;

function controlClasses(hasError: boolean, extraClassName = ""): string {
  return [
    "w-full min-h-[2.625rem] rounded-control border bg-surface px-2.5 py-2 text-body text-foreground placeholder:text-muted-foreground",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    hasError ? "border-state-action" : "border-input",
    extraClassName,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Field(props: FieldProps) {
  const { id, label, hint, error, required = false, className = "" } = props;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const wrapperClasses = ["flex flex-col gap-1", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClasses}>
      <label htmlFor={id} className="text-caption font-semibold text-foreground">
        {label}
        {required && (
          <span className="ml-1 text-state-action" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {props.children !== undefined ? (
        props.children
      ) : props.as === "textarea" ? (
        <textarea
          id={id}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          rows={props.textareaProps?.rows ?? 3}
          {...props.textareaProps}
          className={controlClasses(
            Boolean(error),
            props.textareaProps?.className,
          )}
        />
      ) : (
        <input
          id={id}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...props.inputProps}
          className={controlClasses(Boolean(error), props.inputProps?.className)}
        />
      )}

      {hint && (
        <p id={hintId} className="text-caption text-muted-foreground">
          {hint}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-caption font-medium text-state-action"
        >
          <span aria-hidden="true">! </span>
          {error}
        </p>
      )}
    </div>
  );
}
