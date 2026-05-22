export interface LiveLog {
  id: string;
  timestamp: string;
  type: "api" | "sql" | "notification" | "s3";
  title: string;
  details: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Dentist {
  id: number;
  name: string;
  specialty: string;
  rating: number;
  image: string;
}

export interface DentalService {
  id: number;
  name: string;
  duration: string;
  price: number;
  icon: string;
}

export interface Appointment {
  id: number;
  dentistName: string;
  specialty: string;
  serviceName: string;
  price: number;
  date: string;
  status: string;
}

export interface S3Upload {
  fileName: string;
  size: string;
  timestamp: string;
}
