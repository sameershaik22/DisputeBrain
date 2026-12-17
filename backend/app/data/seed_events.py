from app.models.schemas import MerchantEvent

# Realistic 45-day multi-channel merchant telemetry for Acme Tech Gear
# Includes Hero Case (ORD-89412 / Rohan Mehta) + supporting multi-account fraud & legitimate evidence trails.

MERCHANT_EVENTS: list[MerchantEvent] = [
    # --- HERO CASE: ORD-89412 ($2,400, Rohan Mehta, cross-account friendly fraud) ---
    MerchantEvent(
        event_id="EVT-1001",
        timestamp="2026-11-05T10:14:00Z",
        channel="order",
        customer_email="rohan.mehta94@gmail.com",
        entity_tags=["ORD-89412", "rohan.mehta94@gmail.com", "dev_fp_99a2", "103.21.164.88", "42 Indiranagar 100ft Rd"],
        summary=(
            "Order ORD-89412 placed by Rohan Mehta (rohan.mehta94@gmail.com) for Apex Studio Pro Workstation ($2,400.00). "
            "Billing & Shipping: 42 Indiranagar 100ft Rd, Bengaluru 560038. Device fingerprint: dev_fp_99a2, IP: 103.21.164.88. "
            "3DS authentication passed (ECI 05)."
        ),
    ),
    MerchantEvent(
        event_id="EVT-1002",
        timestamp="2026-11-09T14:42:00Z",
        channel="carrier_pod",
        customer_email="rohan.mehta94@gmail.com",
        entity_tags=["ORD-89412", "FEDEX-7729104", "42 Indiranagar 100ft Rd"],
        summary=(
            "Carrier POD FEDEX-7729104 for ORD-89412: Delivered to 42 Indiranagar 100ft Rd, Bengaluru 560038. "
            "Signed by 'R. Mehta' with GPS drop-pin 12.9784N, 77.6408E matching shipping address."
        ),
    ),
    MerchantEvent(
        event_id="EVT-1003",
        timestamp="2026-11-13T09:18:00Z",
        channel="support_chat",
        customer_email="r.mehta@apexworks.in",
        entity_tags=["TKT-4410", "r.mehta@apexworks.in", "dev_fp_99a2", "42 Indiranagar 100ft Rd", "SN-APEX-99210"],
        summary=(
            "Support Ticket #TKT-4410 opened from alt email r.mehta@apexworks.in using device dev_fp_99a2 (same Indiranagar address): "
            "'Hey team, my Apex Studio Pro (SN-APEX-99210) arrived on Nov 9—outer box had a tiny corner scuff so I would appreciate a $150 credit, otherwise setup is working great!'"
        ),
    ),
    MerchantEvent(
        event_id="EVT-1004",
        timestamp="2026-11-21T18:55:00Z",
        channel="telemetry",
        customer_email="r.mehta@apexworks.in",
        entity_tags=["ORD-89412", "SN-APEX-99210", "dev_fp_99a2", "103.21.164.88", "rohan.mehta94@gmail.com"],
        summary=(
            "Telemetry log for serial SN-APEX-99210 (linked to ORD-89412): 14 active companion-app sessions logged between Nov 10 and Nov 21 "
            "from IP 103.21.164.88 and device dev_fp_99a2—12 days AFTER delivery."
        ),
    ),

    # --- SUPPORTING REALISTIC CASES (Days 1-29 learning progression) ---
    MerchantEvent(
        event_id="EVT-0901",
        timestamp="2026-11-01T11:05:00Z",
        channel="order",
        customer_email="priya.kapoor@studio9.io",
        entity_tags=["ORD-88101", "priya.kapoor@studio9.io", "dev_fp_31b1", "49.36.112.40"],
        summary="Order ORD-88101 ($490.00 Annual Pro Plan) by Priya Kapoor (priya.kapoor@studio9.io). Device dev_fp_31b1, IP 49.36.112.40.",
    ),
    MerchantEvent(
        event_id="EVT-0902",
        timestamp="2026-11-06T16:20:00Z",
        channel="telemetry",
        customer_email="priya.kapoor@studio9.io",
        entity_tags=["ORD-88101", "priya.kapoor@studio9.io", "dev_fp_31b1", "49.36.112.40"],
        summary="Post-purchase SaaS telemetry: priya.kapoor@studio9.io exported 19 API reports across 6 sessions from IP 49.36.112.40 and device dev_fp_31b1.",
    ),
    MerchantEvent(
        event_id="EVT-0903",
        timestamp="2026-11-02T08:45:00Z",
        channel="order",
        customer_email="marcus.vance@gmail.com",
        entity_tags=["ORD-88214", "marcus.vance@gmail.com", "dev_fp_77c8", "172.58.91.14"],
        summary="Order ORD-88214 ($820.00 Mechanical Dock Kit) by Marcus Vance (marcus.vance@gmail.com). Shipping: 742 Evergreen Ave, Austin TX. IP 172.58.91.14.",
    ),
    MerchantEvent(
        event_id="EVT-0904",
        timestamp="2026-11-05T13:10:00Z",
        channel="carrier_pod",
        customer_email="marcus.vance@gmail.com",
        entity_tags=["ORD-88214", "UPS-1Z999AA101", "742 Evergreen Ave"],
        summary="UPS POD 1Z999AA101 for ORD-88214 delivered to 742 Evergreen Ave, Austin TX. Signed by 'M. Vance'.",
    ),
    MerchantEvent(
        event_id="EVT-0905",
        timestamp="2026-11-08T19:02:00Z",
        channel="support_chat",
        customer_email="mvance.backup@proton.me",
        entity_tags=["TKT-4102", "mvance.backup@proton.me", "dev_fp_77c8", "742 Evergreen Ave"],
        summary="Support Ticket #TKT-4102 from mvance.backup@proton.me (same device dev_fp_77c8, Austin TX): 'Dock works with dual 4K monitors, thanks!'",
    ),
    MerchantEvent(
        event_id="EVT-0906",
        timestamp="2026-11-04T09:30:00Z",
        channel="order",
        customer_email="elena.rostova@nordicdesign.se",
        entity_tags=["ORD-88390", "elena.rostova@nordicdesign.se", "dev_fp_55d0", "85.228.14.9"],
        summary="Order ORD-88390 ($1,350.00 Team License x5) by Elena Rostova. IP 85.228.14.9, dev_fp_55d0. Terms & auto-renewal checkbox accepted at checkout.",
    ),
    MerchantEvent(
        event_id="EVT-0907",
        timestamp="2026-11-12T15:11:00Z",
        channel="telemetry",
        customer_email="elena.rostova@nordicdesign.se",
        entity_tags=["ORD-88390", "elena.rostova@nordicdesign.se", "dev_fp_55d0", "85.228.14.9"],
        summary="Account telemetry for ORD-88390: 5 team seats actively used 42 hours total from IP 85.228.14.9; no cancellation click recorded in billing portal.",
    ),
    MerchantEvent(
        event_id="EVT-0908",
        timestamp="2026-11-07T12:00:00Z",
        channel="order",
        customer_email="daniel.k@cloudforge.dev",
        entity_tags=["ORD-88520", "daniel.k@cloudforge.dev", "dev_fp_12e9", "24.18.77.201"],
        summary="Order ORD-88520 ($1,120.00 Calibrated Reference Monitor) by Daniel Kim. Shipping: 119 Pine St, Seattle WA. Device dev_fp_12e9.",
    ),
    MerchantEvent(
        event_id="EVT-0909",
        timestamp="2026-11-10T17:44:00Z",
        channel="carrier_pod",
        customer_email="daniel.k@cloudforge.dev",
        entity_tags=["ORD-88520", "DHL-5582019", "119 Pine St"],
        summary="DHL POD 5582019 for ORD-88520 delivered to 119 Pine St, Seattle WA. Front-desk photo & signature 'D. Kim' captured.",
    ),
    MerchantEvent(
        event_id="EVT-0910",
        timestamp="2026-11-14T10:25:00Z",
        channel="support_chat",
        customer_email="daniel.k@cloudforge.dev",
        entity_tags=["ORD-88520", "TKT-4288", "dev_fp_12e9"],
        summary="Support Ticket #TKT-4288 by daniel.k@cloudforge.dev: 'Monitor calibrated nicely—asking if USB-C cable is rated 100W.'",
    ),
    MerchantEvent(
        event_id="EVT-0911",
        timestamp="2026-11-11T14:15:00Z",
        channel="order",
        customer_email="ananya.iyer@fintechlabs.in",
        entity_tags=["ORD-88705", "ananya.iyer@fintechlabs.in", "dev_fp_84a7", "122.172.81.19"],
        summary="Order ORD-88705 ($680.00 Enterprise API Credits) by Ananya Iyer. IP 122.172.81.19, dev_fp_84a7. AVS & CVV matched.",
    ),
    MerchantEvent(
        event_id="EVT-0912",
        timestamp="2026-11-19T22:08:00Z",
        channel="telemetry",
        customer_email="ananya.iyer@fintechlabs.in",
        entity_tags=["ORD-88705", "ananya.iyer@fintechlabs.in", "dev_fp_84a7", "122.172.81.19"],
        summary="API usage log for ORD-88705: 84,200 API calls consumed using key created from IP 122.172.81.19 (92% of purchased quota used).",
    ),
    MerchantEvent(
        event_id="EVT-0913",
        timestamp="2026-11-15T16:40:00Z",
        channel="order",
        customer_email="lucas.bernard@atelier.fr",
        entity_tags=["ORD-88910", "lucas.bernard@atelier.fr", "dev_fp_60f3", "90.112.44.18"],
        summary="Order ORD-88910 ($1,590.00 Audio DSP Interface) by Lucas Bernard. Shipping: 18 Rue Oberkampf, Paris. Device dev_fp_60f3.",
    ),
    MerchantEvent(
        event_id="EVT-0914",
        timestamp="2026-11-18T11:30:00Z",
        channel="carrier_pod",
        customer_email="lucas.bernard@atelier.fr",
        entity_tags=["ORD-88910", "CHRONO-991042", "18 Rue Oberkampf"],
        summary="Chronopost POD 991042 for ORD-88910 delivered to 18 Rue Oberkampf, Paris. Signed by 'L. Bernard'.",
    ),
    MerchantEvent(
        event_id="EVT-0915",
        timestamp="2026-11-22T09:50:00Z",
        channel="support_chat",
        customer_email="l.bernard.pro@gmail.com",
        entity_tags=["TKT-4399", "l.bernard.pro@gmail.com", "dev_fp_60f3", "18 Rue Oberkampf"],
        summary="Ticket #TKT-4399 from l.bernard.pro@gmail.com (device dev_fp_60f3, 18 Rue Oberkampf): 'DSP unit registered cleanly, requesting invoice PDF.'",
    ),
]
