import nodemailer from "nodemailer";

type AppointmentReminderData = {
  email: string;
  customerName: string;
  businessName: string;
  serviceName: string;
  appointmentDate: string;
  startTime: string;
  appointmentType: "SALON" | "CLINIC";
  doctorName?: string;
};


type RepairReadyData = {
  email: string;
  customerName: string;
  businessName: string;
};

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});


type QueueReminderData = {
  email: string;
  customerName: string;
  businessName: string;
  serviceName: string;
  estimatedWaitingMinutes: number;
  queueType: "SALON" | "CLINIC";
  doctorName?: string;
};


export async function sendOTPEmail(email: string, otp: string) {
  await transporter.sendMail({
    from: `"Suvidha" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Your OTP for Suvidha",
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px;">
        <h2 style="color: #B11226;">Welcome to Suvidha!</h2>
        <p>Use the OTP below to verify your email address.</p>
        <h1 style="letter-spacing: 8px; color: #B11226;">${otp}</h1>
        <p>This OTP is valid for 5 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
      </div>
    `,
  });
}

export async function sendAppointmentReminderEmail(
  data: AppointmentReminderData,
){
  const isClinic = data.appointmentType === "CLINIC";
  
  await transporter.sendMail({
    from:`"Suvidha" <${process.env.SMTP_USER}>`,
    to: data.email,
    subject: `Reminder: Your ${isClinic ? "Clinic" : "Salon"} Appointment`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px;">
        <h2 style="color: #B11226;">Appointment Reminder</h2>
        <p>Hi ${data.customerName},</p>
        <p>This is a reminder that your appointment is coming up.</p>
        <p><strong>Business:</strong> ${data.businessName}</p>
        <p><strong>Service:</strong> ${data.serviceName}</p>
        ${data.doctorName ? `<p><strong>Doctor:</strong> ${data.doctorName}</p>` : ""}
        <p><strong>Date:</strong> ${data.appointmentDate}</p>
        <p><strong>Time:</strong> ${data.startTime}</p>
        <p>Thank you for choosing Suvidha!</p>
      </div>
    `
  })
}


export async function sendQueueReminderEmail(
  data: QueueReminderData,
) {
  await transporter.sendMail({
    from: `"Suvidha" <${process.env.SMTP_USER}>`,
    to: data.email,
    subject: "Your Turn Is Approaching - Suvidha",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px;">
        <h2 style="color: #B11226;">Your Turn Is Approaching!</h2>

        <p>Hi ${data.customerName},</p>

        <p>Your turn is approaching. Please get ready to visit the business.</p>

        <p><strong>Business:</strong> ${data.businessName}</p>
        <p><strong>Service:</strong> ${data.serviceName}</p>

        ${data.doctorName ? `<p><strong>Doctor:</strong> ${data.doctorName}</p>` : ""}

        <p><strong>Estimated waiting time:</strong> Approximately ${data.estimatedWaitingMinutes} minutes</p>

        <p>Thank you for choosing Suvidha!</p>
      </div>
    `,
  });
}


export async function sendRepairReadyEmail(
  data: RepairReadyData,
) {
  await transporter.sendMail({
    from: `"Suvidha" <${process.env.SMTP_USER}>`,
    to: data.email,
    subject: "Your Repair Is Complete - Ready for Pickup!",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px;">
        <h2 style="color: #B11226;">Your Repair Is Complete!</h2>
        <p>Hi ${data.customerName},</p>
        <p>Great news! Your item has been repaired and is ready for pickup.</p>
        <p><strong>Repair Shop:</strong> ${data.businessName}</p>
        <p>Please visit the shop to collect your item.</p>
        <p>Thank you for choosing Suvidha!</p>
      </div>
    `,
  });
}

