const norms = [
  ["Useful life", "20 years", "7, 9"],
  ["Hours in a year, for utilization", "8,766", "31"],
  ["Capital cost, refuse-derived fuel", "₹22 crore per MW", "57"],
  ["Plant load factor from year 2, refuse-derived fuel", "80%", "58"],
  ["Plants' own use (auxiliary consumption)", "15%", "59"],
  ["O&M in the first year, refuse-derived fuel", "8.5% of capital cost", "60"],
  ["O&M escalation", "5.25% a year", "32"],
  ["Fuel cost", "None allowed in the tariff", "62"],
  [
    "Depreciation",
    "4.67% for 15 years, then the rest evenly, down to 10% salvage",
    "25, 26",
  ],
  ["Loan interest", "SBI MCLR plus 2 points, over 15 years", "24"],
  ["Loan repayment", "Equal to each year's depreciation", "24"],
  ["Return on equity", "14%, grossed up for MAT", "26 to 28"],
  [
    "Working capital",
    "1 month of O&M, 45 days of sales, spares at 15% of O&M",
    "29",
  ],
  ["Discount rate", "Post-tax weighted average cost of capital", "19"],
];

const papers = [
  {
    title: "Municipal solid waste fueled power generation for India",
    by: "C. Palanichamy, N. S. Babu and C. Nadarajan",
    where: "IEEE Transactions on Energy Conversion, 2002",
    about: "Includes a feasibility study for a proposed project in Tamil Nadu.",
    href: "https://ieeexplore.ieee.org/document/805183",
  },
  {
    title: "Municipal solid waste as a source of energy",
    by: "R. K. Joshi and S. Ahmed",
    where: "Annual IEEE India Conference (INDICON), 2015",
    about:
      "A short review of the technologies and their environmental effects.",
    href: "https://ieeexplore.ieee.org/document/7443789",
  },
  {
    title: "Waste-to-Energy: Reviewing Gasification of Municipal Solid Waste",
    by: "M. K. Aravindan, G. K. Kantak and B. Wadhwa",
    where:
      "International Conference on Power Energy, Environment & Intelligent Control, 2023",
    about: "Compares gasification methods, fuel conversion and costs.",
    href: "https://ieeexplore.ieee.org/document/10451061",
  },
];

export default function SourcesView() {
  return (
    <div className="page prose">
      <h1>Method and sources</h1>
      <p>
        WattCycle is an indicative planning tool, not a CERC tariff
        determination.
      </p>

      <section>
        <h2>Choosing the plants</h2>
        <p>
          A plant is either built or not, and each one uses up both money and
          waste. That makes this a 0/1 knapsack problem with two limits. The C++
          engine solves it with dynamic programming: it fills a table with the
          best output for every budget and waste supply, then reads off the
          winning mix.
        </p>
        <p>
          The same table holds the answer for every smaller and larger limit, so
          the chart on the Plan page is read straight from it. Plants marked
          “Always build” are paid for first, and the rest compete for what is
          left.
        </p>
        <p>
          To keep the table small, money is counted in steps of ₹0.5 crore and
          waste in steps of 10 tonnes a day. Limits are rounded down and plant
          needs up, so a plan never breaks your limits. It can occasionally miss
          a mix that fits by less than one step.
        </p>
      </section>

      <section>
        <h2>Sharing out the power</h2>
        <p>
          Plants use some of their own output first. The rest goes to services
          through a priority queue, a binary heap that always hands back the
          highest tier next. Services in the same tier are served in the order
          they were added.
        </p>
        <p>
          Plants run day and night, but lamps only burn at night. The lower lamp
          count uses only the surplus made during lamp hours. The higher one
          assumes all of it can be stored.
        </p>
      </section>

      <section>
        <h2>Pricing the power</h2>
        <p>
          Each year's bill is depreciation, loan interest, return on equity,
          O&amp;M and interest on working capital, less any tipping fees. The
          20-year price is the discounted total of those bills divided by the
          discounted units sold.
        </p>
        <p>
          Two things differ from a CERC tariff order. Utilization is the same
          every year, without the lower first-year norm, and the discount rate
          uses the MAT rate you enter as the tax rate. The 70% borrowed share is
          a common default and is not stated in the document below.
        </p>
      </section>

      <section>
        <h2>Finding the grant</h2>
        <p>
          A bigger grant always means a lower price, so the engine finds the
          grant for a target price by halving the range between no grant and the
          full capital cost until it lands on the target. A grant lowers
          depreciation, interest and return on equity. It does not lower
          O&amp;M, which is a share of the full capital cost, so there is a
          price no grant can beat.
        </p>
      </section>

      <section>
        <h2>Checking the plants make sense</h2>
        <p>
          The plant list warns when a plant would have to turn more than 35% of
          the heat in its waste into electricity. It assumes 1,500 kcal/kg for
          municipal waste and 3,000 kcal/kg for refuse-derived fuel. Both the
          threshold and the fuel values are planning assumptions.
        </p>
      </section>

      <section>
        <h2>Norms from CERC</h2>
        <p>
          Page numbers refer to the Statement of Reasons for the CERC Renewable
          Energy Tariff Regulations, 2024. A copy is in the project folder as
          SOR-189.pdf.
        </p>
        <div className="table-scroll">
          <table className="norms">
            <thead>
              <tr>
                <th>Norm</th>
                <th>Value</th>
                <th>Page</th>
              </tr>
            </thead>
            <tbody>
              {norms.map(([name, value, page]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{value}</td>
                  <td>{page}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Further reading</h2>
        <ul className="papers">
          {papers.map((paper) => (
            <li key={paper.href}>
              <a href={paper.href} target="_blank" rel="noreferrer">
                {paper.title}
              </a>
              <span>
                {paper.by}. <cite>{paper.where}</cite>
              </span>
              <span>{paper.about}</span>
            </li>
          ))}
        </ul>
        <p>Reading the full papers may need an IEEE subscription.</p>
      </section>
    </div>
  );
}
