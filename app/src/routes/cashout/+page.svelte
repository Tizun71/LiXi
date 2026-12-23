<script lang="ts">
  // How a recipient turns lì xì into đồng: what works today with real USDC, what the app will
  // plug into, and the legal picture in Vietnam. Every claim links to where it was read.
  import { t } from "#lib/i18n.svelte.ts";

  const SOURCES = {
    lobstrCountries:
      "https://lobstr.freshdesk.com/support/solutions/articles/151000001598-what-countries-are-supported-for-cash-in-and-cash-out-by-moneygram-services-on-lobstr-",
    lobstrSteps:
      "https://lobstr.freshdesk.com/support/solutions/articles/151000108277-how-to-complete-a-cash-out-transaction-via-moneygram-step-by-step-guide-",
    lobstrLimits: "https://lobstr.freshdesk.com/support/solutions/articles/151000130268-how-much-can-i-cash-in-cash-out-with-moneygram-",
    moneygram: "https://www.moneygram.com/intl/stellar/stellar-faq",
    sep24: "https://stellar.org/protocol/sep-24",
    testAnchor: "https://testanchor.stellar.org/.well-known/stellar.toml",
    decree: "https://luatvietnam.vn/tai-chinh/nghi-dinh-284-2026-nd-cp-xu-phat-vi-pham-hanh-chinh-ve-tai-san-ma-hoa-va-thi-truong-440680-d1.html",
  };
</script>

<svelte:head><title>{t("cashout_title")} · Lì xì số</title></svelte:head>

<section class="cashout">
  <h1>{t("cashout_title")}</h1>
  <p class="card demo">🧪 {t("cashout_demo")}</p>

  <h2>{t("cashout_today_title")}</h2>
  <ol class="steps">
    <li><strong>{t("cashout_step1_t")}</strong><p>{t("cashout_step1_b")} <a href="/wallet">{t("cashout_step1_link")}</a></p></li>
    <li><strong>{t("cashout_step2_t")}</strong><p>{t("cashout_step2_b")}</p></li>
    <li><strong>{t("cashout_step3_t")}</strong><p>{t("cashout_step3_b")}</p></li>
  </ol>
  <p class="hint">{t("cashout_limits")}</p>
  <p class="card warn">{t("cashout_vn")}</p>

  <h2>{t("cashout_app_title")}</h2>
  <p>{t("cashout_app_b")}</p>

  <h2>{t("cashout_law_title")}</h2>
  <p class="card law">{t("cashout_law_b")}</p>

  <h2>{t("cashout_sources")}</h2>
  <ul class="links">
    <li><a href={SOURCES.lobstrCountries} target="_blank" rel="noopener">{t("cashout_src_countries")}</a></li>
    <li><a href={SOURCES.lobstrSteps} target="_blank" rel="noopener">{t("cashout_src_steps")}</a></li>
    <li><a href={SOURCES.lobstrLimits} target="_blank" rel="noopener">{t("cashout_src_limits")}</a></li>
    <li><a href={SOURCES.moneygram} target="_blank" rel="noopener">{t("cashout_src_moneygram")}</a></li>
    <li><a href={SOURCES.sep24} target="_blank" rel="noopener">{t("cashout_src_sep24")}</a></li>
    <li><a href={SOURCES.testAnchor} target="_blank" rel="noopener">{t("cashout_src_anchor")}</a></li>
    <li><a href={SOURCES.decree} target="_blank" rel="noopener">{t("cashout_src_decree")}</a></li>
  </ul>
</section>

<style>
  .cashout {
    display: grid;
    gap: 16px;
    max-width: 760px;
  }
  .cashout p,
  .cashout h2 {
    margin: 0;
  }
  .demo {
    font-weight: 600;
    border: 2px dashed var(--gold);
  }
  /* A vertical stepper: numbered gold coins joined by a line, from wallet to cash in hand. */
  .steps {
    display: grid;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: step;
  }
  .steps li {
    counter-increment: step;
    position: relative;
    padding: 4px 0 28px 60px;
  }
  .steps li:last-child {
    padding-bottom: 4px;
  }
  .steps li::before {
    content: counter(step);
    position: absolute;
    left: 0;
    top: 0;
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff1b8, #f2c14e 55%, #c98d16);
    box-shadow: inset 0 0 0 3px rgb(143 11 32 / 0.22), 0 6px 14px rgb(201 141 22 / 0.3);
    font: 700 1.15rem var(--serif);
    color: #3a0a0c;
  }
  .steps li:not(:last-child)::after {
    content: "";
    position: absolute;
    left: 19px;
    top: 46px;
    bottom: 6px;
    width: 2px;
    border-radius: 2px;
    background: linear-gradient(180deg, #e0a73e, rgb(224 167 62 / 0.25));
  }
  .steps strong {
    display: block;
    padding-top: 8px;
    font-size: 1.05rem;
  }
  .steps p {
    margin: 6px 0 0;
    color: var(--muted);
  }
  .warn {
    background: rgb(232 182 74 / 0.1);
    border: 1px solid rgb(232 182 74 / 0.6);
  }
  .law {
    background: rgb(179 18 31 / 0.14);
  }
  .links {
    display: grid;
    gap: 8px;
    margin: 0;
    padding-left: 20px;
  }
</style>
