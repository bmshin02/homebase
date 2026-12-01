import Form from "next/form";
import { buttonVariants } from "@/components/ui/button";

const field = "grid min-w-0 gap-1 text-sm font-bold";
const control =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function StorageSearchForm() {
  return (
    <section id="find-your-space" className="rounded-3xl bg-card p-5 shadow-float sm:p-7">
      <h2 className="mb-4 text-2xl font-semibold">Find your space</h2>
      <Form action="/find-storage" className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className={field}>
          Near campus
          <select name="campus" className={control}>
            <option value="uci">UC Irvine</option>
          </select>
        </label>
        <label className={field}>
          Start date
          <input name="startDate" type="date" className={control} />
        </label>
        <label className={field}>
          End date
          <input name="endDate" type="date" className={control} />
        </label>
        <label className={field}>
          Number of boxes
          <input name="boxes" type="number" min={1} defaultValue={6} required className={control} />
        </label>
        <label className={field}>
          Moving method
          <select name="moving" className={control}>
            <option value="self-drop-off">Self drop-off</option>
            <option value="host-pickup">Host pickup</option>
            <option value="partner-movers">Partner movers</option>
          </select>
        </label>
        <button type="submit" className={buttonVariants({ className: "sm:col-span-full sm:justify-self-end" })}>
          Find my storage
        </button>
      </Form>
    </section>
  );
}
