import React, { useId } from "react";
import InfoTooltip from "../../components/InfoTooltip";
import ImageDropzone from "../../components/ImageDropzone";

export default function InferenceImageFields({ comparison }) {
  const {
    compareFile,
    setCompareFile,
    expectedLabel,
    setExpectedLabel,
    setCompareResult,
    setCompareError,
    isDigitDataset,
    availableClasses,
    useLabelSelect,
  } = comparison;
  const compareFileId = useId();
  const expectedLabelId = useId();
  const expectedDatalistId = useId();
  return (
    <div className="grid two">
      <div className="field">
        <label htmlFor={compareFileId}>
          Image file
          <span className="required-indicator" aria-hidden="true">
            *
          </span>{" "}
          <InfoTooltip label="About image file">
            PNG or JPEG · at most 5 MB / 16 megapixels · preprocessed using each
            run’s recorded dataset transform
          </InfoTooltip>
        </label>
        <ImageDropzone
          id={compareFileId}
          name="file"
          file={compareFile}
          required
          onFileChange={(nextFile) => {
            setCompareFile(nextFile);
            setCompareResult(null);
            setCompareError("");
          }}
        />
      </div>

      <div className="field">
        <label htmlFor={expectedLabelId}>
          {isDigitDataset
            ? "Correct digit (optional)"
            : "Correct class label (optional)"}{" "}
          <InfoTooltip label="About expected label">
            Provide the true label to check whether each checkpoint got this
            image right.
          </InfoTooltip>
        </label>
        {useLabelSelect ? (
          <select
            id={expectedLabelId}
            name="expected_label"
            value={expectedLabel}
            onChange={(e) => {
              setExpectedLabel(e.target.value);
              setCompareResult(null);
              setCompareError("");
            }}
          >
            <option value="">
              Not provided (prediction &amp; confidence only)
            </option>
            {availableClasses.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input
              id={expectedLabelId}
              name="expected_label"
              type="text"
              list={expectedDatalistId}
              value={expectedLabel}
              placeholder={
                availableClasses.length
                  ? `e.g. ${availableClasses.slice(0, 3).join(", ")}`
                  : "Enter expected class label"
              }
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setExpectedLabel(e.target.value);
                setCompareResult(null);
                setCompareError("");
              }}
            />
            <datalist id={expectedDatalistId}>
              {availableClasses.map((label) => (
                <option key={label} value={label} />
              ))}
            </datalist>
          </>
        )}
      </div>
    </div>
  );
}
