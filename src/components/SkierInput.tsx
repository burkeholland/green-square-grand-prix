import { useEffect, useRef, useState } from "react";

export interface UserSuggestion {
  login: string;
  name: string | null;
  avatarUrl: string;
}

const resultCache = new Map<string, UserSuggestion[]>();

async function searchUsers(query: string, signal: AbortSignal): Promise<UserSuggestion[]> {
  const key = query.toLowerCase();
  const cached = resultCache.get(key);
  if (cached) return cached;
  const response = await fetch(`/api/users?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) return [];
  const payload = (await response.json()) as { users?: UserSuggestion[] };
  const users = payload.users ?? [];
  resultCache.set(key, users);
  return users;
}

interface SkierInputProps {
  id: string;
  value: string;
  exclude: string[];
  invalid: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}

export function SkierInput({ id, value, exclude, invalid, describedBy, onChange }: SkierInputProps) {
  const [results, setResults] = useState<UserSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${id}-suggestions`;

  useEffect(() => {
    const query = value.trim().replace(/^@/, "");
    if (!typed.current || !/^[A-Za-z0-9-]{1,39}$/.test(query)) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchUsers(query, controller.signal)
        .then((users) => {
          setResults(users);
          setActive(-1);
          setOpen(document.activeElement === inputRef.current);
        })
        .catch(() => undefined);
    }, resultCache.has(query.toLowerCase()) ? 0 : 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const taken = new Set(exclude.map((login) => login.trim().toLowerCase()).filter(Boolean));
  const options = results.filter((user) => !taken.has(user.login.toLowerCase()));
  const showing = open && options.length > 0;

  const pick = (user: UserSuggestion) => {
    typed.current = false;
    onChange(user.login);
    setOpen(false);
    setResults([]);
    setActive(-1);
  };

  return (
    <div className="skier-combo">
      <input
        ref={inputRef}
        id={id}
        value={value}
        placeholder="github-username"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showing}
        aria-controls={listId}
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          typed.current = true;
          onChange(event.target.value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && showing) {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === "ArrowDown" && options.length) {
            event.preventDefault();
            setOpen(true);
            setActive((current) => (showing ? (current + 1) % options.length : 0));
          } else if (event.key === "ArrowUp" && showing) {
            event.preventDefault();
            setActive((current) => (current <= 0 ? options.length - 1 : current - 1));
          } else if ((event.key === "Enter" || event.key === "Tab") && showing && active >= 0) {
            event.preventDefault();
            pick(options[active]);
          }
        }}
      />
      {showing && (
        <ul className="skier-suggestions" id={listId} role="listbox" aria-label="GitHub users">
          {options.map((user, index) => (
            <li
              key={user.login}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : undefined}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(user)}
            >
              <img src={user.avatarUrl || `https://github.com/${encodeURIComponent(user.login)}.png?size=64`} alt="" />
              <span className="skier-suggestion-login">{user.login}</span>
              {user.name && <span className="skier-suggestion-name">{user.name}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
