import { useMemo, useState } from "react";
import { Country, State } from "country-state-city";
import { usersApi } from "../api/users.api";
import ProfileDialog from "./ProfileDialog";

function codeFor(options, name) {
  return options.find((item) => item.name.toLowerCase() === name?.toLowerCase())?.isoCode || "";
}
function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}

export default function BasicInfoModal({ profile, accessToken, onSaved, onClose }) {
  const countries = useMemo(() => Country.getAllCountries(), []);
  const [country, setCountry] = useState(() => codeFor(countries, profile.location?.country));
  const provinces = useMemo(() => (country ? State.getStatesOfCountry(country) : []), [country]);
  const [province, setProvince] = useState(() => codeFor(provinces, profile.location?.province));
  const [gender, setGender] = useState(profile.gender.toLowerCase());
  const [birthday, setBirthday] = useState(String(profile.age || "").slice(0, 10));
  const [dirty, setDirty] = useState(false);
  async function save() {
    if (!accessToken) throw new Error("Missing access token.");
    const { user } = await usersApi.updateMe(accessToken, {
      gender,
      birthday: birthday || null,
      location: {
        country: countries.find((c) => c.isoCode === country)?.name || "",
        province: provinces.find((p) => p.isoCode === province)?.name || "",
      },
    });
    if (user) onSaved(user);
  }
  return (
    <ProfileDialog
      title="Edit Basic Info"
      dirty={dirty}
      onClose={onClose}
      onSave={save}
      saveLabel="Save Changes"
    >
      <div className="row g-3" onChange={() => setDirty(true)}>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="gender">
            Gender
          </label>
          <select
            className="form-select"
            id="gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
          >
            <option value="">Not set</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </div>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="birthday">
            Birthday
          </label>
          <input
            className="form-control"
            id="birthday"
            type="date"
            max={today()}
            defaultValue={birthday}
            aria-describedby="age-help"
            onChange={(e) => setBirthday(e.target.value)}
          />
          <div className="form-text" id="age-help">
            Age is automatically computed from your birthday.
          </div>
        </div>
        <h3 className="h6 mb-0">Location</h3>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="country">
            Country
          </label>
          <select
            className="form-select"
            id="country"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setProvince("");
            }}
          >
            <option value="">Select country</option>
            {countries.map((c) => (
              <option key={c.isoCode} value={c.isoCode}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="province">
            Province / State
          </label>
          <select
            className="form-select"
            id="province"
            disabled={!country}
            value={province}
            onChange={(e) => setProvince(e.target.value)}
          >
            <option value="">Select province (optional)</option>
            {provinces.map((p) => (
              <option key={p.isoCode} value={p.isoCode}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </ProfileDialog>
  );
}
