import { Link } from "react-router";
import type { Deal } from "../../api/types";
import { LateTag, StageTag } from "../../components/ui/Tag";
import { formatDateShort } from "../../lib/dates";
import { usd } from "../../lib/money";

/** One deal in a record page's compact list. */
export function DealRow({ deal, showOrganization }: { deal: Deal; showOrganization?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <Link to={`/deals/${deal.id}`} className="font-semibold">
          {deal.name}
        </Link>
        <div className="mt-0.5 flex items-center gap-2 text-[12px] text-muted">
          <StageTag stage={deal.stage} />
          {showOrganization && <span>{deal.organization_name ?? "No organization"}</span>}
          <span className={`num ${deal.late ? "font-semibold text-raspberry-text" : ""}`}>{formatDateShort(deal.close_date)}</span>
          {deal.late && <LateTag />}
        </div>
      </div>
      <span className="num shrink-0 font-semibold">{usd(deal.value_cents)}</span>
    </li>
  );
}
