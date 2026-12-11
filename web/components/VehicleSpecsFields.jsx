import { useLang } from "../context/LanguageContext";
import { useEffect, useId, useState } from "react";
import { vehicleCatalog } from "../lib/vehicleCatalog";

export default function VehicleSpecsFields({ category, formData, setFormData }) {
  const { t } = useLang();
  const s = formData.specs_json || {};
  const subtype = String(formData.subtype || "");
  const setField = (key, value) => setFormData((prev) => ({ ...prev, specs_json: { ...(prev.specs_json || {}), [key]: value } }));
  const isGolfCategory = category === "Carros de golf / seguridad";
  const isAuto = category === "Auto" || category === "Camión" || category === "Moto" || isGolfCategory;
  const isNautica = category === "Náutica";
  const isGolfCart = isGolfCategory || (category === "Auto" && /golf|seguridad/i.test(subtype));
  const isDealerListing = s.owner_condition === "Concesionaria";
  const catalog = vehicleCatalog[category];
  const guided = Boolean(catalog && !isGolfCart);
  const id = useId();
  const [quote, setQuote] = useState(null);
  const canEstimate = guided && formData.listing_type === "venta" && (!s.plan_ahorro || s.plan_ahorro === "No") &&
    s.brand?.trim() && s.model?.trim() && /^\d{4}$/.test(s.year || "");
  const key = canEstimate ? new URLSearchParams({
    category, country: formData.country, currency: formData.currency,
    ...Object.fromEntries(["brand","model","year","km","fuel","transmission","engine"].map(k => [k, s[k] ?? ""])),
  }).toString() : "";
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/vehicle-estimate?${key}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const { estimate, internalUnavailable, market } = await response.json();
        if (!controller.signal.aborted) setQuote({ key, estimate, internalUnavailable, market });
      } catch {
        if (!controller.signal.aborted) setQuote({ key, error: true });
      }
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  const activeQuote = quote?.key === key ? quote : null;
  const amount = (value) => `${formData.currency} ${value.toLocaleString("es-AR")}`;
  const average = (estimate, fallback) => estimate ? (
    <div><b>{amount(estimate.value)}</b> · {estimate.count} avisos comparables</div>
  ) : <div>{fallback}</div>;
  const choice = (field, label, options, onChange = value => setField(field, value), inputMode) => (
    <div style={{ minWidth: 0 }}>
      <input style={styles.input} aria-label={label} placeholder={label} list={options.length ? `${id}-${field}` : undefined}
        inputMode={inputMode} value={s[field] ?? ""} onChange={e => onChange(e.target.value)} />
      {options.length > 0 && <datalist id={`${id}-${field}`}>{options.map(value => <option key={value} value={value} />)}</datalist>}
    </div>
  );
  if (!isAuto && !isNautica) return null;

  return (
    <div style={styles.wrap}>
      <h3 style={styles.title}>{t("technical_sheet", "Ficha tecnica")}</h3>
      <div style={styles.grid}>
        {choice("brand", t("brand_label", "Marca"), guided ? Object.keys(catalog).sort((a, b) => a.localeCompare(b, "es")) : [], brand => {
          setFormData(prev => ({ ...prev, specs_json: { ...prev.specs_json, brand, model: "" } }));
        })}
        {choice("model", t("model_label", "Modelo"), guided ? Object.entries(catalog).find(([brand]) => brand.toLowerCase() === String(s.brand || "").trim().toLowerCase())?.[1] || [] : [])}
        {choice("year", t("year_label", "Año"), guided ? Array.from({length: 77}, (_, i) => new Date().getFullYear() + 1 - i) : [], undefined, "numeric")}
      </div>
      {isAuto && !isGolfCart ? <div style={styles.grid}>
        {choice("km", t("vehicle_km", "Kilómetros"), [], value => setField("km", value.replace(/[^0-9]/g, "").slice(0, 8)), "numeric")}
        {choice("fuel", t("filter_fuel", "Combustible"), ["Nafta","Diésel","Nafta/GNC","Eléctrico","Híbrido"])}
        {choice("transmission", t("vehicle_transmission", "Transmisión"), ["Manual","Automática","CVT","Semiautomática"])}
      </div> : null}
      {(category === "Auto" || category === "Camión") && !isGolfCart ? <div style={styles.grid}>
        {choice("doors", t("vehicle_doors", "Puertas"), [2,3,4,5])}
        {choice("engine", t("filter_engine", "Motor"), category === "Auto" ? ["1.0","1.2","1.3","1.4","1.5","1.6","1.8","2.0","2.2","2.4","2.8","3.0"] : ["3.0","4.5","5.9","6.7","9.0","13.0"])}
        {choice("color", t("vehicle_color", "Color"), ["Blanco","Negro","Gris","Plata","Rojo","Azul","Verde","Beige"])}
      </div> : null}
      {(category === "Auto" || category === "Camión" || category === "Moto") && !isGolfCart ? <div style={styles.grid}>
        <select style={styles.input} value={s.owner_condition || ""} onChange={(e)=>setField("owner_condition", e.target.value)}>
          <option value="">{t("vehicle_owner_origin", "Titularidad / origen")}</option>
          <option value="Primer dueño">{t("vehicle_first_owner", "Primer dueno")}</option>
          <option value="Segundo dueño">{t("vehicle_second_owner", "Segundo dueno")}</option>
          <option value="Concesionaria">{t("vehicle_dealer", "Concesionaria")}</option>
        </select>
        <select style={styles.input} value={s.plan_ahorro || ""} onChange={(e)=>setField("plan_ahorro", e.target.value)}>
          <option value="">{t("vehicle_savings_plan", "Plan de ahorro")}</option>
          <option value="No">{t("no", "No")}</option>
          <option value="Sí, adjudicado">{t("vehicle_awarded", "Si, adjudicado")}</option>
          <option value="Sí, en cuotas">{t("vehicle_installments", "Si, en cuotas")}</option>
          <option value="Consultar">{t("vehicle_ask", "Consultar")}</option>
        </select>
        <input style={styles.input} placeholder={t("vehicle_condition", "Estado general")} value={s.condition || ""} onChange={(e)=>setField("condition", e.target.value)} />
      </div> : null}
      {isDealerListing && (category === "Auto" || category === "Camión" || category === "Moto") && !isGolfCart ? <div style={styles.grid}>
        <input style={styles.input} placeholder={t("dealer_name", "Nombre de concesionaria")} value={s.dealer_name || ""} onChange={(e)=>setField("dealer_name", e.target.value)} />
        <input style={styles.input} placeholder={t("dealer_stock_code", "Codigo de stock")} value={s.stock_code || ""} onChange={(e)=>setField("stock_code", e.target.value)} />
        <select style={styles.input} value={s.warranty || ""} onChange={(e)=>setField("warranty", e.target.value)}>
          <option value="">{t("dealer_warranty", "Garantia")}</option>
          <option value="Garantia incluida">{t("dealer_warranty_included", "Garantia incluida")}</option>
          <option value="Consultar garantia">{t("dealer_warranty_ask", "Consultar garantia")}</option>
          <option value="Sin garantia">{t("dealer_warranty_none", "Sin garantia")}</option>
        </select>
        <select style={styles.input} value={s.financing || ""} onChange={(e)=>setField("financing", e.target.value)}>
          <option value="">{t("dealer_financing", "Financiacion / permuta")}</option>
          <option value="Financiacion disponible">{t("dealer_financing_available", "Financiacion disponible")}</option>
          <option value="Toma permuta">{t("dealer_trade_in", "Toma permuta")}</option>
          <option value="Contado">{t("dealer_cash", "Contado")}</option>
          <option value="Consultar">{t("vehicle_ask", "Consultar")}</option>
        </select>
        <input style={styles.input} placeholder={t("dealer_original_url", "Link del aviso original")} value={s.original_url || ""} onChange={(e)=>setField("original_url", e.target.value)} />
        <input style={styles.input} placeholder={t("dealer_internal_notes", "Notas internas / sucursal")} value={s.dealer_notes || ""} onChange={(e)=>setField("dealer_notes", e.target.value)} />
      </div> : null}
      {category === "Moto" ? <div style={styles.grid}>
        <input style={styles.input} placeholder={t("vehicle_cc", "Cilindrada")} value={s.cc || ""} onChange={(e)=>setField("cc", e.target.value)} />
        <input style={styles.input} placeholder={t("vehicle_motorcycle_type", "Tipo de moto")} value={s.type || ""} onChange={(e)=>setField("type", e.target.value)} />
        <input style={styles.input} placeholder={t("vehicle_color", "Color")} value={s.color || ""} onChange={(e)=>setField("color", e.target.value)} />
      </div> : null}
      {isGolfCart ? <div style={styles.grid}>
        <input style={styles.input} placeholder={t("golf_passengers", "Pasajeros / capacidad")} value={s.passengers || ""} onChange={(e)=>setField("passengers", e.target.value)} />
        <input style={styles.input} placeholder={t("golf_max_speed", "Velocidad max. km/h")} value={s.max_speed || ""} onChange={(e)=>setField("max_speed", e.target.value)} />
        <input style={styles.input} placeholder={t("golf_range", "Autonomia (km o hs)")} value={s.range || ""} onChange={(e)=>setField("range", e.target.value)} />
      </div> : null}
      {isNautica ? <div style={styles.grid}>
        <input style={styles.input} placeholder={t("nautical_length", "Eslora")} value={s.length || ""} onChange={(e)=>setField("length", e.target.value)} />
        <input style={styles.input} placeholder={t("nautical_beam", "Manga")} value={s.beam || ""} onChange={(e)=>setField("beam", e.target.value)} />
        <input style={styles.input} placeholder={t("nautical_cabins", "Cabinas")} value={s.cabins || ""} onChange={(e)=>setField("cabins", e.target.value)} />
        <input style={styles.input} placeholder={t("filter_engine", "Motor")} value={s.engine || ""} onChange={(e)=>setField("engine", e.target.value)} />
      </div> : null}
      {guided && formData.listing_type === "venta" && <section aria-live="polite" style={styles.estimate}>
        <strong>Valor orientativo</strong>
        {!key ? <div>Sin estimación</div> : !activeQuote ? <div>Consultando avisos comparables…</div> : activeQuote.error ? <div>Consulta no disponible.</div> : <>
          <div style={styles.grid}>
            <div><strong>Promedio en Casa-Car</strong>{average(activeQuote.estimate, activeQuote.internalUnavailable ? "Consulta no disponible." : "No hay suficientes avisos comparables.")}</div>
            <div><strong>Promedio en el mercado</strong>{average(activeQuote.market?.estimate, activeQuote.market?.status === "unsupported" ? "No disponible para este país." : activeQuote.market?.status === "insufficient" ? "No hay suficientes avisos comparables." : "Consulta no disponible.")}</div>
          </div>
          <small>Precios publicados, no precios de cierre ni tasación.</small>
        </>}
      </section>}
    </div>
  );
}

const styles = {
  wrap: { display: "grid", gap: 12, padding: 18, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" },
  title: { margin: 0, fontSize: 20, color: "#111827" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 220px),1fr))", gap: 12 },
  input: { width: "100%", minWidth: 0, boxSizing: "border-box", padding: "13px 14px", border: "1px solid #d1d5db", borderRadius: 14, fontSize: 16, background: "#fff" },
  estimate: { padding: 12, border: "1px solid #b9ccc5", borderRadius: 8, background: "#f0f7f4", color: "#163b30" },
};
