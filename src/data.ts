export interface CodeSnippet {
  name: string;
  language: string;
  path: string;
  content: string;
}

export const androidSnippets: CodeSnippet[] = [
  {
    name: "ApiService.kt",
    language: "kotlin",
    path: "com.dentalbooking.network/ApiService.kt",
    content: `package com.dentalbooking.network

import com.dentalbooking.data.dto.*
import retrofit2.Response
import retrofit2.http.*

interface ApiService {
    @POST("api/auth/register")
    suspend fun register(@Body request: RegisterRequest): Response<AuthResponse>

    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @GET("api/appointments")
    suspend fun getAppointments(
        @Header("Authorization") token: String
    ): List<AppointmentDTO>

    @POST("api/appointments/book")
    suspend fun bookAppointment(
        @Header("Authorization") token: String,
        @Body booking: BookingRequest
    ): Response<BookingResponse>

    @POST("api/cloud/upload")
    suspend fun uploadDentalScan(
        @Header("Authorization") token: String,
        @Body document: S3UploadRequest
    ): Response<S3UploadResponse>
}`
  },
  {
    name: "Appointment.kt",
    language: "kotlin",
    path: "com.dentalbooking.domain.model/Appointment.kt",
    content: `package com.dentalbooking.domain.model

/**
 * Clean Architecture Pure Domain Model representing a Dental Appointment.
 * Totally decoupled from local room DB annotations and remote network DTO serialization.
 */
data class Appointment(
    val id: Int,
    val dentistName: String,
    val specialty: String,
    val serviceName: String,
    val price: Int,
    val date: String,
    val status: String
) {
    val isUpcoming: Boolean
        get() = status == "scheduled"
}`
  },
  {
    name: "BookingViewModel.kt",
    language: "kotlin",
    path: "com.dentalbooking.presentation/BookingViewModel.kt",
    content: `package com.dentalbooking.presentation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.dentalbooking.domain.usecase.BookAppointmentUseCase
import com.dentalbooking.domain.usecase.GetAppointmentsUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class BookingViewModel @Inject constructor(
    private val bookUseCase: BookAppointmentUseCase,
    private val getAppointmentsUseCase: GetAppointmentsUseCase
) : ViewModel() {

    private val _uiState = MutableStateFlow<BookingState>(BookingState.Idle)
    val uiState = _uiState.asStateFlow()

    private val _appointments = MutableStateFlow<List<Appointment>>(emptyList())
    val appointments = _appointments.asStateFlow()

    fun fetchAppointments() {
        viewModelScope.launch {
            _uiState.value = BookingState.Loading
            try {
                val list = getAppointmentsUseCase()
                _appointments.value = list
                _uiState.value = BookingState.Success
            } catch (e: Exception) {
                _uiState.value = BookingState.Error(e.message ?: "Network error")
            }
        }
    }

    fun makeBooking(dentistId: Int, serviceId: Int, dateStr: String) {
        viewModelScope.launch {
            _uiState.value = BookingState.Submitting
            try {
                val success = bookUseCase(dentistId, serviceId, dateStr)
                if (success) {
                    _uiState.value = BookingState.BookingCreated
                    fetchAppointments() // Fast refresh
                } else {
                    _uiState.value = BookingState.Error("Dentist slot unavailable")
                }
            } catch (e: Exception) {
                _uiState.value = BookingState.Error(e.message ?: "Booking compilation failed")
            }
        }
    }
}`
  },
  {
    name: "RepositoryImpl.kt",
    language: "kotlin",
    path: "com.dentalbooking.data.repository/BookingRepositoryImpl.kt",
    content: `package com.dentalbooking.data.repository

import com.dentalbooking.domain.repository.BookingRepository
import com.dentalbooking.domain.model.Appointment
import com.dentalbooking.network.ApiService
import com.dentalbooking.data.local.SessionManager
import javax.inject.Inject

class BookingRepositoryImpl @Inject constructor(
    private val apiService: ApiService,
    private val sessionManager: SessionManager
) : BookingRepository {

    override suspend fun getAppointments(): List<Appointment> {
        val jwtToken = sessionManager.getAuthToken() ?: throw IllegalStateException("Not logged in")
        val dtoList = apiService.getAppointments("Bearer $jwtToken")
        
        // Map data transfer objects (DTO) to Clean Domain structures
        return dtoList.map { dto ->
            Appointment(
                id = dto.id,
                dentistName = dto.dentistName,
                specialty = dto.specialty,
                serviceName = dto.serviceName,
                price = dto.price,
                date = dto.date,
                status = dto.status
            )
        }
    }

    override suspend fun book(dentistId: Int, serviceId: Int, date: String): Boolean {
        val jwtToken = sessionManager.getAuthToken() ?: return false
        val response = apiService.bookAppointment(
            token = "Bearer $jwtToken",
            booking = BookingRequest(dentistId, serviceId, date)
        )
        return response.isSuccessful
    }
}`
  },
  {
    name: "NetworkModule.kt",
    language: "kotlin",
    path: "com.dentalbooking.di/NetworkModule.kt",
    content: `package com.dentalbooking.di

import com.dentalbooking.network.ApiService
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    @Provides
    @Singleton
    fun provideOkHttpClient(): OkHttpClient {
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BODY
        }
        return OkHttpClient.Builder()
            .addInterceptor(logging)
            .build()
    }

    @Provides
    @Singleton
    fun provideRetrofit(okHttpClient: OkHttpClient): Retrofit {
        return Retrofit.Builder()
            .baseUrl("http://10.0.2.2:3000/") // Bridge host path to local Node emulator
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }

    @Provides
    @Singleton
    fun provideApiService(retrofit: Retrofit): ApiService {
        return retrofit.create(ApiService::class.java)
    }
}`
  },
  {
    name: "BookingScreen.kt",
    language: "kotlin",
    path: "com.dentalbooking.ui.screens/BookingScreen.kt",
    content: `package com.dentalbooking.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dentalbooking.presentation.BookingViewModel

@Composable
fun BookingScreen(
    viewModel: BookingViewModel,
    onNavigateBack: () -> Unit
) {
    var selectedDentist by remember { mutableStateOf<Int?>(null) }
    var selectedService by remember { mutableStateOf<Int?>(null) }
    var selectedDate by remember { mutableStateOf("") }

    val uiState by viewModel.uiState.collectAsState()

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Book Your Dental Appointment", style = MaterialTheme.typography.headlineMedium)
        
        Spacer(modifier = Modifier.height(16.dp))
        
        // Custom interactive dentist list drops
        DentistsSelector(onSelected = { selectedDentist = it.id })
        
        Spacer(modifier = Modifier.height(12.dp))
        
        ServicesSelector(onSelected = { selectedService = it.id })
        
        Spacer(modifier = Modifier.height(12.dp))
        
        DateSelector(onDatePicked = { selectedDate = it })
        
        Spacer(modifier = Modifier.weight(1f))
        
        Button(
            onClick = {
                if (selectedDentist != null && selectedService != null && selectedDate.isNotEmpty()) {
                    viewModel.makeBooking(selectedDentist!!, selectedService!!, selectedDate)
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = uiState !is BookingState.Submitting
        ) {
            if (uiState is BookingState.Submitting) {
                CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, size = 18.dp)
            } else {
                Text("Confirm Booking via Retrofit")
            }
        }
    }
}`
  }
];

export const backendSnippets: CodeSnippet[] = [
  {
    name: "server.ts",
    language: "typescript",
    path: "server.ts",
    content: `import express from "express";
import { GoogleGenAI } from "@google/genai";
import dbPool from "./repository/db";
import authenticateToken from "./middleware/authMiddleware";

const app = express();
app.use(express.json());

// Auth endpoints
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  // Express Sequelize/PG pool queries inserting record & returning JWT token
});

// App booking routes (Retrofit targets)
app.post("/api/appointments/book", authenticateToken, async (req, res) => {
  const { dentistId, serviceId, date } = req.body;
  // Trigger PostgreSQL transaction, generate FCM payload & return OK
});

app.listen(3000, "0.0.0.0", () => {
  console.log("Dental Booking express server listening on port 3000");
});`
  },
  {
    name: "authMiddleware.ts",
    language: "typescript",
    path: "middleware/authMiddleware.ts",
    content: `import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "fallback_dental_booking_secret";

export default function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.header("Authorization");
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Access Denied. JWT Token missing." });
  }

  try {
    const verifiedUser = jwt.verify(token, JWT_SECRET);
    req.user = verifiedUser;
    next();
  } catch (err) {
    res.status(403).json({ error: "Invalid Signatures on Bearer Token Supplied" });
  }
}`
  },
  {
    name: "database.sql",
    language: "sql",
    path: "repository/database.sql",
    content: `-- PostgreSQL Relational Schema Design
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    dentist_id INT NOT NULL,
    service_id INT NOT NULL,
    appointment_date TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'canceled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    name: "s3Upload.ts",
    language: "typescript",
    path: "utils/s3Upload.ts",
    content: `import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3Client = new S3Client({ region: process.env.AWS_REGION });

export async function uploadMedicalScan(userId: number, fileBuffer: Buffer, fileName: string) {
  const s3Key = \`patients/\${userId}/scans/\${Date.now()}_\${fileName}\`;
  
  const uploadCommand = new PutObjectCommand({
    Bucket: "aws-s3-dental-scans-bucket",
    Key: s3Key,
    Body: fileBuffer,
    ContentType: "image/jpeg"
  });

  await s3Client.send(uploadCommand);
  return \`https://aws-s3-dental-scans-bucket.s3.amazonaws.com/\${s3Key}\`;
}`
  }
];
