import React, {useMemo} from "react";
import {useTranslation} from "react-i18next";
import {SelectField} from "@/components/SelectField";
import {LocationBody, useGeoCities, useGeoCountries, useGeoStates} from "@/hooks/useApi";

export type LocationErrors = Partial<Record<keyof LocationBody, string>>;

/** Country -> state -> city dropdowns. A field is hidden when the level above has no entries. */
export function LocationFields({value, onChange, errors = {}}: {
    value: LocationBody; onChange: (next: LocationBody) => void; errors?: LocationErrors;
}) {
    const {t} = useTranslation();
    const countries = useGeoCountries();
    const states = useGeoStates(value.country);
    const cities = useGeoCities(value.country, value.state);

    const countryOptions = useMemo(() => (countries.data ?? []).map(x => ({value: x.code, label: `${x.flag}  ${x.name}`})), [countries.data]);
    const stateOptions = useMemo(() => (states.data ?? []).map(x => ({value: x.code, label: x.name})), [states.data]);
    const cityOptions = useMemo(() => (cities.data ?? []).map(name => ({value: name, label: name})), [cities.data]);

    const hasStates = !value.country || states.isLoading || stateOptions.length > 0;
    const hasCities = !value.state || cities.isLoading || cityOptions.length > 0;

    return (
        <>
            <SelectField label={t('auth.country')} icon="globe-outline" value={value.country} placeholder={t('auth.selectCountry')}
                         options={countryOptions} loading={countries.isLoading} error={errors.country}
                         onSelect={(country) => country !== value.country && onChange({country, state: '', city: ''})}/>
            {hasStates && (
                <SelectField label={t('auth.state')} icon="map-outline" value={value.state} placeholder={t('auth.selectState')}
                             options={stateOptions} loading={states.isLoading && Boolean(value.country)} disabled={!value.country} error={errors.state}
                             onSelect={(state) => state !== value.state && onChange({...value, state, city: ''})}/>
            )}
            {hasStates && hasCities && (
                <SelectField label={t('auth.city')} icon="location-outline" value={value.city} placeholder={t('auth.selectCity')}
                             options={cityOptions} loading={cities.isLoading && Boolean(value.state)} disabled={!value.state} error={errors.city}
                             onSelect={(city) => onChange({...value, city})}/>
            )}
        </>
    );
}
