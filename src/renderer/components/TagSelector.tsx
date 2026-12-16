import { Autocomplete, createFilterOptions } from "@mui/material";
import { FC, useEffect, useState } from "react";

import { GET_UNIQUE_TAGS } from "../../shared/constants";
import { ipcRenderer } from "../../shared/electron";
import { formatTag } from "../../shared/validators";
import TextField from "./TextField";

export type TagSelectorProps = {
  tags: string[];
  onChangeTags: (tags: string[]) => void;
};

// A dropdown entry is either an existing tag or an offer to create the typed one.
type TagOption = { label: string; tag: string };

const filter = createFilterOptions<TagOption>();

const toOption = (tag: string): TagOption => ({ label: tag, tag });

const TagSelector: FC<TagSelectorProps> = ({ tags, onChangeTags }) => {
  const [tagOptions, setTagOptions] = useState([] as string[]);
  const [inputValue, setInputValue] = useState("");

  useEffect(() => {
    ipcRenderer.once(GET_UNIQUE_TAGS, (_, args) => {
      if (args.tags && !args.err) {
        setTagOptions(args.tags);
      }
    });
    ipcRenderer.send(GET_UNIQUE_TAGS);
  }, []);

  const current = tags || [];

  // Formats the tags, drops empty ones and duplicates, and reports the result.
  const saveTags = (arr: string[]): void => {
    const formatted = arr.map(formatTag).filter((tag) => tag !== "");
    onChangeTags(Array.from(new Set(formatted)));
  };

  const addTyped = (): void => {
    const tag = formatTag(inputValue);
    if (tag) {
      saveTags(current.concat(tag));
    }
    setInputValue("");
  };

  return (
    <Autocomplete<TagOption, true, false, true>
      multiple
      freeSolo
      id="tags-outlined"
      options={tagOptions.map(toOption)}
      value={current.map(toOption)}
      inputValue={inputValue}
      onInputChange={(_, value, reason) => {
        // MUI resets the input after a selection; keep it in step.
        setInputValue(reason === "reset" ? "" : value);
      }}
      isOptionEqualToValue={(option, value) =>
        option.tag === (typeof value === "string" ? value : value.tag)
      }
      getOptionLabel={(option) => (typeof option === "string" ? option : option.label)}
      filterSelectedOptions
      filterOptions={(options, params) => {
        const filtered = filter(options, params);
        const typed = formatTag(params.inputValue);
        const exists = [...tagOptions, ...current].some(
          (tag) => tag.toLowerCase() === typed.toLowerCase(),
        );
        if (typed && !exists) {
          filtered.push({ label: `Add "${typed}"`, tag: typed });
        }
        return filtered;
      }}
      onChange={(_, arr) => {
        // Typed text arrives as a string, picked entries as options.
        saveTags(arr.map((item) => (typeof item === "string" ? item : item.tag)));
      }}
      onBlur={addTyped}
      renderInput={(params) => (
        <TextField
          {...params}
          variant="outlined"
          label="Tags..."
          placeholder="Type a tag and press Enter"
          onKeyDown={(e) => {
            // Enter adds the tag; it must not submit the surrounding form.
            if (e.key === "Enter") {
              e.preventDefault();
            }
          }}
        />
      )}
    />
  );
};
export default TagSelector;
