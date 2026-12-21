const bcrypt = require('bcryptjs');
const db = require('../models');
const logger = require('../utils/logger');

const COUNTRY_GROUPS = [
  {
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
    currency: 'USD',
    clients: [
      { companyName: 'Hudson Technologies Inc.', industry: 'FinTech', tier: 'enterprise', status: 'active', mrr: 18500, healthScore: 89, churnRiskScore: 11 },
      { companyName: 'Apex Cloud Systems', industry: 'SaaS', tier: 'enterprise', status: 'active', mrr: 14200, healthScore: 84, churnRiskScore: 16 },
      { companyName: 'BlueRidge Logistics', industry: 'Logistics', tier: 'growth', status: 'at_risk', mrr: 6800, healthScore: 48, churnRiskScore: 66 },
    ],
  },
  {
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    clients: [
      { companyName: 'IndusPay Digital Pvt Ltd', industry: 'FinTech', tier: 'enterprise', status: 'active', mrr: 12500, healthScore: 91, churnRiskScore: 9 },
      { companyName: 'Vanguard MedTech India', industry: 'Healthcare', tier: 'growth', status: 'active', mrr: 7400, healthScore: 78, churnRiskScore: 22 },
      { companyName: 'Sahyadri Retail Group', industry: 'Retail', tier: 'starter', status: 'onboarding', mrr: 3200, healthScore: 74, churnRiskScore: 24 },
    ],
  },
  {
    country: 'United Kingdom',
    countryCode: 'GB',
    timezone: 'Europe/London',
    currency: 'GBP',
    clients: [
      { companyName: 'Thames Capital Partners', industry: 'Finance', tier: 'enterprise', status: 'active', mrr: 16000, healthScore: 86, churnRiskScore: 14 },
      { companyName: 'Albion Health Analytics', industry: 'Healthcare', tier: 'growth', status: 'active', mrr: 8100, healthScore: 72, churnRiskScore: 28 },
      { companyName: 'Caledonia Media Labs', industry: 'Media', tier: 'starter', status: 'at_risk', mrr: 3600, healthScore: 52, churnRiskScore: 61 },
    ],
  },
  {
    country: 'Germany',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    currency: 'EUR',
    clients: [
      { companyName: 'RheinWerk Automation GmbH', industry: 'Manufacturing', tier: 'enterprise', status: 'active', mrr: 15500, healthScore: 88, churnRiskScore: 12 },
      { companyName: 'NordStern Mobility AG', industry: 'Automotive', tier: 'growth', status: 'active', mrr: 7900, healthScore: 80, churnRiskScore: 19 },
      { companyName: 'Bavaria BioSystems', industry: 'Biotech', tier: 'growth', status: 'onboarding', mrr: 6100, healthScore: 76, churnRiskScore: 21 },
    ],
  },
  {
    country: 'Singapore',
    countryCode: 'SG',
    timezone: 'Asia/Singapore',
    currency: 'SGD',
    clients: [
      { companyName: 'Merlion Maritime AI', industry: 'Shipping', tier: 'enterprise', status: 'active', mrr: 13800, healthScore: 90, churnRiskScore: 10 },
      { companyName: 'Straits Quant Advisors', industry: 'FinTech', tier: 'growth', status: 'active', mrr: 8500, healthScore: 81, churnRiskScore: 18 },
      { companyName: 'Orchard Commerce Pte', industry: 'E-Commerce', tier: 'starter', status: 'active', mrr: 3900, healthScore: 77, churnRiskScore: 23 },
    ],
  },
  {
    country: 'Australia',
    countryCode: 'AU',
    timezone: 'Australia/Sydney',
    currency: 'AUD',
    clients: [
      { companyName: 'SouthernCross Mining Tech', industry: 'Energy', tier: 'enterprise', status: 'active', mrr: 11900, healthScore: 83, churnRiskScore: 17 },
      { companyName: 'HarbourBridge Insurance', industry: 'Insurance', tier: 'growth', status: 'at_risk', mrr: 6400, healthScore: 44, churnRiskScore: 72 },
      { companyName: 'Outback AgriCloud', industry: 'AgriTech', tier: 'starter', status: 'active', mrr: 2900, healthScore: 79, churnRiskScore: 20 },
    ],
  },
  {
    country: 'Canada',
    countryCode: 'CA',
    timezone: 'America/Toronto',
    currency: 'CAD',
    clients: [
      { companyName: 'MapleLeaf AI Robotics', industry: 'Robotics', tier: 'enterprise', status: 'active', mrr: 13400, healthScore: 87, churnRiskScore: 13 },
      { companyName: 'Laurentian BankTech', industry: 'FinTech', tier: 'growth', status: 'active', mrr: 7200, healthScore: 75, churnRiskScore: 25 },
      { companyName: 'Pacific Timber Supply', industry: 'Supply Chain', tier: 'starter', status: 'onboarding', mrr: 3100, healthScore: 73, churnRiskScore: 26 },
    ],
  },
  {
    country: 'Japan',
    countryCode: 'JP',
    timezone: 'Asia/Tokyo',
    currency: 'JPY',
    clients: [
      { companyName: 'Shinkansen Robotics KK', industry: 'Robotics', tier: 'enterprise', status: 'active', mrr: 17200, healthScore: 93, churnRiskScore: 7 },
      { companyName: 'Kansai Precision IoT', industry: 'IoT', tier: 'growth', status: 'active', mrr: 8300, healthScore: 82, churnRiskScore: 18 },
      { companyName: 'Sakura Retail Cloud', industry: 'Retail', tier: 'starter', status: 'active', mrr: 3400, healthScore: 76, churnRiskScore: 22 },
    ],
  },
  {
    country: 'United Arab Emirates',
    countryCode: 'AE',
    timezone: 'Asia/Dubai',
    currency: 'AED',
    clients: [
      { companyName: 'Crescent Sovereign Tech', industry: 'GovTech', tier: 'enterprise', status: 'active', mrr: 19000, healthScore: 92, churnRiskScore: 8 },
      { companyName: 'Oasis Aviation Systems', industry: 'Aviation', tier: 'growth', status: 'active', mrr: 8900, healthScore: 80, churnRiskScore: 20 },
      { companyName: 'Dune Logistics Hub', industry: 'Logistics', tier: 'starter', status: 'at_risk', mrr: 3800, healthScore: 49, churnRiskScore: 64 },
    ],
  },
];

const daysFromNow = (days) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};

async function runSeed() {
  try {
    await db.sequelize.authenticate();
    await db.sequelize.sync({ force: true });

    const passwordHash = await bcrypt.hash('Password@123', 10);

    // 1. Demo Users
    const adminUser = await db.User.create({
      name: 'Admin User',
      email: 'admin@clientsphere.in',
      passwordHash,
      role: 'admin',
      timezone: 'Asia/Kolkata',
      phone: '+91-98200-00001',
    });

    const priyaUser = await db.User.create({
      name: 'Priya Nair',
      email: 'priya@clientsphere.in',
      passwordHash,
      role: 'manager',
      timezone: 'Asia/Kolkata',
      phone: '+91-98200-00002',
    });

    const clientUser = await db.User.create({
      name: 'Hudson Portal User',
      email: 'client@hudson.com',
      passwordHash,
      role: 'client',
      timezone: 'America/New_York',
      phone: '+1-212-555-0199',
    });

    const arjunUser = await db.User.create({
      name: 'Arjun Mehta',
      email: 'arjun@clientsphere.in',
      passwordHash,
      role: 'manager',
      timezone: 'Asia/Kolkata',
      phone: '+91-98200-00003',
    });

    // 2. 27 Clients across 9 Country Groups
    const createdClients = [];
    for (const group of COUNTRY_GROUPS) {
      for (let i = 0; i < group.clients.length; i += 1) {
        const c = group.clients[i];
        const ownerId = i === 1 ? arjunUser.id : priyaUser.id;
        const slug = c.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const client = await db.Client.create({
          companyName: c.companyName,
          country: group.country,
          countryCode: group.countryCode,
          timezone: group.timezone,
          industry: c.industry,
          tier: c.tier,
          status: c.status,
          email: `contact@${slug}.example`,
          currency: group.currency,
          mrr: c.mrr,
          healthScore: c.healthScore,
          churnRiskScore: c.churnRiskScore,
          ownerId,
          onboardingDate: daysFromNow(-180 + i * 30),
          lastInteractionAt: daysFromNow(c.status === 'at_risk' ? -21 : -3),
          notes: `${group.country} (${group.timezone}) account`,
        });
        createdClients.push(client);
      }
    }

    // Link client@hudson.com to Hudson Technologies Inc.
    const hudsonClient = createdClients[0];
    await clientUser.update({ clientId: hudsonClient.id });

    // 3. Contacts (1 primary contact per client = 27 contacts)
    const contacts = [];
    for (let i = 0; i < createdClients.length; i += 1) {
      const c = createdClients[i];
      const contact = await db.Contact.create({
        clientId: c.id,
        name: `Primary Contact ${i + 1}`,
        email: `lead${i + 1}@client-domain.example`,
        designation: 'VP Operations',
        timezone: c.timezone,
        isPrimary: true,
      });
      contacts.push(contact);
    }

    // 4. Projects & Milestones
    const project1 = await db.Project.create({
      clientId: hudsonClient.id,
      managerId: priyaUser.id,
      name: 'Hudson AI Analytics Rollout',
      description: 'Enterprise deployment across US East & West regions.',
      status: 'active',
      priority: 'high',
      budget: 95000,
      progress: 65,
      startDate: daysFromNow(-40),
      dueDate: daysFromNow(30),
    });

    const project2 = await db.Project.create({
      clientId: createdClients[2].id,
      managerId: priyaUser.id,
      name: 'BlueRidge Fleet Telemetry Integration',
      status: 'on_hold',
      priority: 'urgent',
      budget: 48000,
      progress: 40,
      startDate: daysFromNow(-60),
      dueDate: daysFromNow(10),
    });

    await db.Milestone.bulkCreate([
      { projectId: project1.id, title: 'SSO & Security Sign-off', status: 'completed', dueDate: daysFromNow(-10), completedAt: daysFromNow(-12), weight: 30 },
      { projectId: project1.id, title: 'Production Cutover', status: 'in_progress', dueDate: daysFromNow(15), weight: 70 },
      { projectId: project2.id, title: 'API Gateway Patch', status: 'delayed', dueDate: daysFromNow(-2), weight: 50 },
    ]);

    // 5. Interactions
    await db.Interaction.bulkCreate([
      {
        clientId: hudsonClient.id,
        contactId: contacts[0].id,
        userId: priyaUser.id,
        channel: 'meeting',
        subject: 'Q4 Executive Review',
        summary: 'Client is thrilled with onboarding velocity and positive ROI.',
        sentimentScore: 0.85,
        sentimentLabel: 'positive',
        occurredAt: daysFromNow(-2),
      },
      {
        clientId: createdClients[2].id,
        contactId: contacts[2].id,
        userId: priyaUser.id,
        channel: 'call',
        subject: 'Escalation on delayed milestone',
        summary: 'Customer expressed concern over telemetry delays.',
        sentimentScore: -0.65,
        sentimentLabel: 'negative',
        occurredAt: daysFromNow(-21),
      },
    ]);

    // 6. Meetings (UTC datetimes + IANA timezone)
    await db.Meeting.create({
      clientId: hudsonClient.id,
      organizerId: priyaUser.id,
      title: 'Hudson Weekly Sync',
      agenda: 'Review production cutover readiness.',
      timezone: hudsonClient.timezone,
      startTimeUtc: daysFromNow(2),
      endTimeUtc: new Date(daysFromNow(2).getTime() + 3600000),
      status: 'scheduled',
    });

    // 7. Promises
    await db.ClientPromise.bulkCreate([
      {
        clientId: hudsonClient.id,
        ownerId: priyaUser.id,
        title: 'Deliver SOC2 compliance packet',
        dueDateUtc: daysFromNow(5),
        status: 'open',
      },
      {
        clientId: createdClients[2].id,
        ownerId: priyaUser.id,
        title: 'Send root cause analysis report',
        dueDateUtc: daysFromNow(-1),
        status: 'overdue',
      },
    ]);

    // 8. Invoices
    await db.Invoice.bulkCreate([
      {
        invoiceNumber: 'INV-2026-0001',
        clientId: hudsonClient.id,
        projectId: project1.id,
        currency: 'USD',
        amount: 18500,
        amountPaid: 18500,
        status: 'paid',
        issueDate: daysFromNow(-35),
        dueDate: daysFromNow(-5),
        paidAt: daysFromNow(-10),
      },
      {
        invoiceNumber: 'INV-2026-0002',
        clientId: createdClients[2].id,
        projectId: project2.id,
        currency: 'USD',
        amount: 6800,
        amountPaid: 0,
        status: 'overdue',
        issueDate: daysFromNow(-45),
        dueDate: daysFromNow(-15),
      },
    ]);

    // 9. Issues & Issue Comments
    const issue1 = await db.Issue.create({
      issueNumber: 'ISS-2026-001',
      clientId: createdClients[2].id,
      assigneeId: priyaUser.id,
      title: 'Telemetry webhook 502 error during peak window',
      description: 'Intermittent 502 responses observed in US-East ingestion endpoint.',
      priority: 'critical',
      status: 'in_progress',
      slaDueAt: daysFromNow(1),
    });

    await db.IssueComment.create({
      issueId: issue1.id,
      authorId: priyaUser.id,
      body: 'Engineering team is analyzing gateway logs; hotfix staged.',
      isInternal: false,
    });

    // 10. Alerts
    await db.Alert.create({
      clientId: createdClients[2].id,
      type: 'churn_risk',
      severity: 'high',
      title: 'Churn risk elevated for BlueRidge Logistics',
      message: 'Health score dropped to 48 with an overdue invoice and critical issue.',
    });

    // 11. Health History
    await db.HealthHistory.bulkCreate(
      createdClients.slice(0, 5).map((c) => ({
        clientId: c.id,
        healthScore: c.healthScore,
        churnRiskScore: c.churnRiskScore,
        breakdown: { engagement: 80, payment: 85, support: 78 },
        recordedAt: new Date(),
      }))
    );

    // 12. Notifications
    await db.Notification.create({
      userId: priyaUser.id,
      type: 'churn_risk',
      title: 'At-Risk Client Alert: BlueRidge Logistics',
      message: 'Immediate follow-up recommended for BlueRidge Logistics.',
      entityType: 'client',
      entityId: createdClients[2].id,
    });

    // 13. Documents (metadata)
    await db.Document.create({
      clientId: hudsonClient.id,
      uploadedById: adminUser.id,
      title: 'Hudson Master Services Agreement',
      originalFilename: 'hudson-msa-2026.pdf',
      storedFilename: 'seed-hudson-msa-2026.pdf',
      mimeType: 'application/pdf',
      fileSize: 204800,
      category: 'contract',
    });

    // 14. Settings
    await db.Setting.bulkCreate([
      { key: 'sla.critical.hours', value: '4', description: 'Critical issue SLA target in hours' },
      { key: 'sla.high.hours', value: '8', description: 'High priority issue SLA target in hours' },
      { key: 'health.at_risk.threshold', value: '60', description: 'Health score threshold below which client is at_risk' },
    ]);

    // 15. Holidays (across 9 country groups)
    await db.Holiday.bulkCreate([
      { countryCode: 'US', countryName: 'United States', timezone: 'America/New_York', name: 'Independence Day', holidayDate: '2026-07-04' },
      { countryCode: 'IN', countryName: 'India', timezone: 'Asia/Kolkata', name: 'Republic Day', holidayDate: '2026-01-26' },
      { countryCode: 'GB', countryName: 'United Kingdom', timezone: 'Europe/London', name: 'Spring Bank Holiday', holidayDate: '2026-05-25' },
      { countryCode: 'DE', countryName: 'Germany', timezone: 'Europe/Berlin', name: 'German Unity Day', holidayDate: '2026-10-03' },
      { countryCode: 'SG', countryName: 'Singapore', timezone: 'Asia/Singapore', name: 'National Day', holidayDate: '2026-08-09' },
      { countryCode: 'AU', countryName: 'Australia', timezone: 'Australia/Sydney', name: 'Australia Day', holidayDate: '2026-01-26' },
      { countryCode: 'CA', countryName: 'Canada', timezone: 'America/Toronto', name: 'Canada Day', holidayDate: '2026-07-01' },
      { countryCode: 'JP', countryName: 'Japan', timezone: 'Asia/Tokyo', name: 'Culture Day', holidayDate: '2026-11-03' },
      { countryCode: 'AE', countryName: 'United Arab Emirates', timezone: 'Asia/Dubai', name: 'UAE National Day', holidayDate: '2026-12-02' },
    ]);

    // 16. Audit Log
    await db.AuditLog.create({
      userId: adminUser.id,
      action: 'DATABASE_SEEDED',
      entityType: 'system',
      details: { clients: createdClients.length, countries: COUNTRY_GROUPS.length, users: 3 },
    });

    logger.info(`Seeded ${createdClients.length} clients across ${COUNTRY_GROUPS.length} countries and 4 demo users.`);
    console.log(`Seed complete: ${createdClients.length} clients across ${COUNTRY_GROUPS.length} countries, 4 demo users.`);
  } catch (err) {
    logger.error('Seed failed', { error: err.message, stack: err.stack });
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await db.sequelize.close();
  }
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed, COUNTRY_GROUPS };
