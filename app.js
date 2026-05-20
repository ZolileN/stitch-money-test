import express from 'express';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

const STITCH_BASE_URL = 'https://express.stitch.money';

// 1. Helper function to fetch a short-lived (15min) Stitch Express token
async function getClientToken() {
  try {
    const response = await axios.post(`${STITCH_BASE_URL}/api/v1/token`, {
      clientId: process.env.STITCH_CLIENT_ID,
      clientSecret: process.env.STITCH_CLIENT_SECRET,
      scope: 'client_paymentrequest'
    });
    console.log('✅ Token acquired successfully');
    return response.data.data.accessToken;
  } catch (error) {
    console.error('Authentication failed:', error.response?.data || error.message);
    throw error;
  }
}

// 2. Endpoint to initiate a checkout and generate the Stitch Express payment link
app.post('/api/checkout', async (req, res) => {
  try {
    const token = await getClientToken();

    // Create a payment link via Stitch Express REST API
    // Amounts are in South African cents (e.g. 15000 = R150.00)
    const result = await axios.post(`${STITCH_BASE_URL}/api/v1/payment-links`, {
      amount: 15000,                          // R150.00 in cents
      payerName: "Test Customer",
      merchantReference: "MLK-ORDER-101",
      payerEmailAddress: "test@mlkcomputer.co.za",
    }, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const paymentData = result.data.data.payment;
    
    // Send the payment link back to your frontend checkout button
    res.json({
      success: true,
      message: "Payment link generated successfully.",
      paymentLinkId: paymentData.id,
      redirectUrl: paymentData.link,
      amount: `R${(paymentData.amount / 100).toFixed(2)}`,
      status: paymentData.status
    });

  } catch (error) {
    console.error('Checkout error:', error.response?.data || error.message);
    res.status(500).json({ success: false, error: error.response?.data || error.message });
  }
});

// 3. Webhook listener to intercept payment events from Stitch Express
app.post('/api/webhooks/stitch', (req, res) => {
  const event = req.body;
  console.log('--- Incoming Stitch Webhook Event ---');
  console.log(JSON.stringify(event, null, 2));
  
  // Acknowledge receipt to avoid retries
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Stitch Express checkout runner live on port ${PORT}`));
