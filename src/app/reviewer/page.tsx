import type { Metadata } from 'next';
import { Fragment } from 'react';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { SiteHeader, SiteFooter } from '@/components/public-site';
import snapshot from '@/data/reviewer-snapshot.json';
import {
  completedJobFigures,
  confirmedJobValue,
  ownerReviewConfirmation,
  reviewerCash,
} from '@/lib/reviewer-records';
import { ReviewerRegister } from '@/components/reviewer-register';

export const metadata: Metadata = {
  title: 'Investor Overview | ITZ Engineering',
  description:
    'An introduction to ITZ Metal Works: completed fabrication projects, design capability and a connected business workflow.',
  robots: { index: false, follow: false },
};

export default function ReviewerPage() {
  const maxCompletedAmount = Math.max(...completedJobFigures.map((j) => j.amount));

  return (
    <div className="public-site">
      <SiteHeader reviewer />
      <main id="main-content" className="site-container">
        <section className="site-review-hero">
          <p className="site-kicker">Investor overview · Prepared 22 December 2026</p>
          <h1>
            Real craft.
            <br />A more connected <em>business.</em>
          </h1>
          <p>
            I.T.Z Metal Works brings custom fabrication and a digital business workspace together.
            Explore the completed work, the design approach and the system connecting the workshop
            to its clients.
          </p>
          <div className="site-actions">
            <a className="site-button" href="#evidence">
              Explore the evidence
              <ArrowUpRight size={17} />
            </a>
            <a
              className="site-button secondary"
              href="mailto:mulumbakacm@gmail.com?subject=ITZ%20investor%20discussion"
            >
              Arrange a conversation
            </a>
          </div>
          <div className="site-review-meta-row">
            <span>ISSUER: I.T.Z METAL WORKS LTD</span>
            <span>BASE: BWAISE, KAMPALA, UGANDA</span>
            <span>SNAPSHOT: {snapshot.asOf}</span>
          </div>
        </section>

        <section aria-label="Business facts and figures" className="site-metrics">
          {[
            [
              `At least UGX ${ownerReviewConfirmation.minimumCompletedWorkUgx / 1000000}m`,
              'Completed work · owner-confirmed minimum',
            ],
            [
              `At least ${ownerReviewConfirmation.minimumWorkspaceJobsCompletedPercent}%`,
              'Of workspace jobs complete · owner confirmation',
            ],
            [
              (snapshot.figures.currencies[0].recordedPayments / 1000000).toFixed(2) + 'm',
              'UGX · payments recorded on invoices',
            ],
            [String(snapshot.records.length), 'Invoice and quotation copies available'],
          ].map(([value, label]) => (
            <div className="site-metric" key={label}>
              <strong>{value}</strong>
              <p>{label}</p>
            </div>
          ))}
        </section>

        <p className="site-archive-note">
          As of {ownerReviewConfirmation.asOf}, the owner confirms a minimum completed-work value
          of UGX 100 million and that at least 85% of workspace jobs are complete. Payment status
          varies. These are owner-confirmed figures, not totals calculated from the register below;
          recorded invoice payments and document values overlap and are not added together.
        </p>

        <section className="site-section" aria-labelledby="financial-records-heading">
          <div className="site-heading">
            <div>
              <p className="site-kicker">Figures you can trace</p>
              <h2 id="financial-records-heading">
                The financial <em>record.</em>
              </h2>
            </div>
            <p>
              {snapshot.figures.invoices} invoices and {snapshot.figures.quotations} quotations in
              the current workspace snapshot. Two additional historical quotations are included in
              the document library.
            </p>
          </div>
          <div
            className="site-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Financial figures and definitions"
          >
            <table className="site-table">
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col">Value</th>
                  <th scope="col">Scope and basis</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Five documented completed-job examples</th>
                  <td className="site-number">{reviewerCash(confirmedJobValue)}</td>
                  <td>
                    Five supplied quotation jobs; completion and full payment confirmed by the
                    owner.
                  </td>
                </tr>
                {snapshot.figures.currencies.map((f) => (
                  <Fragment key={f.currency}>
                    {[
                      [
                        'Invoice face value',
                        f.invoiceValue,
                        'Issued invoices in the platform; reconstructed from three original quotations.',
                      ],
                      [
                        'Payments recorded',
                        f.recordedPayments,
                        'The payment entries recorded on those invoices. These are owner-confirmed records.',
                      ],
                      [
                        'Recorded invoice balance',
                        f.invoiceBalance,
                        'Outstanding balance on the three invoices in this snapshot.',
                      ],
                      [
                        'Quotation face value',
                        f.quotationValue,
                        `${f.pricedQuotations} priced quotations. One additional schedule has no entered prices. This is document face value, not an additional revenue total.`,
                      ],
                    ].map(([label, value, basis]) => (
                      <tr key={f.currency + label}>
                        <th scope="row">{label}</th>
                        <td className="site-number">{reviewerCash(Number(value), f.currency)}</td>
                        <td>{basis}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="site-note">
            The original quotations and their reconstructed invoices remain separate documents.
            Quotation values, invoice values and the five-job register are overlapping views of the
            business and must not be summed as sales.
          </p>
          <a className="site-button secondary" href="#documents">
            Inspect all supporting documents
            <ArrowUpRight size={16} />
          </a>
        </section>

        <section className="site-section site-split">
          <div>
            <p className="site-kicker">Business at a glance</p>
            <h2>
              Made to order.
              <br />
              Built around <em>a brief.</em>
            </h2>
            <p className="site-section-intro">
              The supplied archive spans gates, doors, windows, railings, canopies and custom
              furniture. Quotations connect these ideas to materials, labour and transport.
            </p>
            <div className="site-process-photo-wrap">
              <Image
                className="site-process-photo"
                src="/site/building-metalwork.webp"
                width={700}
                height={500}
                alt="Building facade during construction with fitted windows and metalwork"
              />
              <span className="site-photo-stamp">SITE INSTALLATION / ARCHIVE</span>
            </div>
          </div>
          <div className="site-evidence-stack">
            <article className="site-evidence">
              <span className="site-kicker">Commercial model</span>
              <h3>Project-based fabrication</h3>
              <p>
                Scope and measurements lead to a bespoke quotation. Material, consumable, labour and
                transport lines are set out in the supplied documents.
              </p>
            </article>
            <article className="site-evidence">
              <span className="site-kicker">Completed work</span>
              <h3>From quotation to delivery</h3>
              <p>
                The owner confirms that at least 85% of workspace jobs are complete and that payment
                status varies. The five examples below are separately confirmed as paid and complete,
                with their original scopes and supporting commercial documents.
              </p>
            </article>
            <article className="site-evidence">
              <span className="site-kicker">Operating base</span>
              <h3>Bwaise, Kampala</h3>
              <p>
                I.T.Z Metal Works Ltd is based at Bwaise, opposite Total. Clients can contact the
                workshop directly to discuss measurements, materials and a project quotation.
              </p>
            </article>
          </div>
        </section>

        <section className="site-section" id="evidence">
          <div className="site-heading">
            <div>
              <p className="site-kicker">Completed commissions</p>
              <h2>
                From brief to <em>built.</em>
              </h2>
            </div>
            <p>
              Five examples confirmed as completed and paid by the business owner, organised from
              the supplied commercial records. They are a subset of the wider completed work.
            </p>
          </div>

          <div
            className="site-scale-chart"
            role="region"
            aria-label="Relative scale of the five documented completed-job examples"
          >
            <div className="site-scale-chart-head">
              <h3>Relative scale of documented examples</h3>
              <span>Combined five-job total: {reviewerCash(confirmedJobValue)}</span>
            </div>
            <div className="site-scale-bars">
              {[...completedJobFigures]
                .sort((a, b) => b.amount - a.amount)
                .map((job) => (
                  <div className="site-scale-row" key={job.id}>
                    <span className="site-scale-row-label">{job.title}</span>
                    <div className="site-scale-track" aria-hidden="true">
                      <div
                        className="site-scale-fill"
                        style={{ width: `${Math.max(6, (job.amount / maxCompletedAmount) * 100)}%` }}
                      />
                    </div>
                    <span className="site-scale-value">{reviewerCash(job.amount)}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="site-evidence-grid">
            {[
              [
                'Kiosk fabrication',
                'Steel enclosure, roof sheets, timber boards, hardware and fabrication.',
                'Q-ITZ-2026-015',
              ],
              [
                'Storage compartments',
                'Steel and timber shelving with fixings and fabrication.',
                'Q-ITZ-2026-014',
              ],
              [
                'Door & window fabrication',
                'An itemised fabrication scope covering steel sections, louvres, hardware and finishing.',
                'Q-ITZ-2026-010',
              ],
              [
                'Door & window package',
                'Three doors, three large windows and two bathroom windows.',
                'Doors and windows quotation',
              ],
              [
                'Gazebo fabrication',
                'A 21 × 21 ft outdoor structure, documented through a material schedule and design proposal.',
                'Gazebo quotation',
              ],
            ].map(([title, scope, reference], index) => (
              <article className="site-evidence" key={title}>
                <span className="site-kicker">Completed · Paid</span>
                <h3>{title}</h3>
                <strong className="site-evidence-amount">
                  {reviewerCash(completedJobFigures[index].amount)}
                </strong>
                <p>{scope}</p>
                <small className="site-record-reference">{reference}</small>
              </article>
            ))}
          </div>
        </section>

        <ReviewerRegister />

        <section className="site-section site-split">
          <div>
            <p className="site-kicker">A system around the workshop</p>
            <h2>
              One journey.
              <br />
              Three useful <em>spaces.</em>
            </h2>
            <p className="site-section-intro">
              The MVP connects the public introduction, private project communication and internal
              administration.
            </p>
          </div>
          <div className="site-process">
            {[
              [
                'Public website',
                'A curated portfolio and a direct project enquiry give prospective clients a clear starting point.',
              ],
              [
                'Client project space',
                'Document-specific links bring together the shared document, gallery, conversation and payment evidence.',
              ],
              [
                'Business studio',
                'Authorised administrators manage quotations, invoices, clients, expenses, payments, reports and the source archive.',
              ],
            ].map(([title, text], i) => (
              <div key={title} className="site-process-row">
                <span>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="site-section site-split">
          <div>
            <p className="site-kicker">Design capability</p>
            <h2>
              Make the idea
              <br />
              <em>visible.</em>
            </h2>
            <p className="site-section-intro">
              Dimensioned design packs translate a conversation into something a client can review.
            </p>
          </div>
          <div>
            <div className="site-process-photo-wrap" style={{ marginTop: 0 }}>
              <Image
                src="/site/wash-table-study.webp"
                width={842}
                height={595}
                alt="Three design views of a wash table"
                style={{ width: '100%', height: 'auto' }}
              />
            </div>
            <p className="site-archive-note">
              Wash-table design study: steel frame, timber top and stainless steel sink. The pack
              includes elevations, a cutting list, finish options and an approval form.
            </p>
          </div>
        </section>

        <section className="site-contact site-review-contact">
          <div className="site-contact-info">
            <p className="site-kicker">Continue the conversation</p>
            <h2>
              Meet the business.
              <br />
              Review the <em>detail.</em>
            </h2>
            <p>
              Discuss the workshop, explore the completed work and see the business studio with the
              owner.
            </p>
            <div className="site-actions">
              <a
                className="site-button"
                href="mailto:mulumbakacm@gmail.com?subject=ITZ%20business%20review"
              >
                Request a business review
              </a>
              <a className="site-button secondary" href="tel:+256704758195">
                Call 0704 758 195
              </a>
            </div>
          </div>
          <div className="site-review-disclosure">
            <h3>About this overview</h3>
            <p>
              This overview brings together the supplied business archive and the owner&apos;s
              confirmation of completed, paid work. Client records and original documents are kept
              in the authorised business studio.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
