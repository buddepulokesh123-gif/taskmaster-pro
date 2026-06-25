package com.taskmaster.controller;

import com.taskmaster.dto.AuthResponse;
import com.taskmaster.dto.LoginRequest;
import com.taskmaster.dto.RegisterRequest;
import com.taskmaster.model.User;
import com.taskmaster.security.JwtUtil;
import com.taskmaster.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;
    private final AuthenticationManager authenticationManager;
    private final JwtUtil jwtUtil;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        User user = userService.register(request);

        UserDetails userDetails = new org.springframework.security.core.userdetails.User(
                user.getUsername(), user.getPassword(), java.util.List.of());
        String token = jwtUtil.generateToken(userDetails);

        AuthResponse response = new AuthResponse(token, user.getId(), user.getUsername(),
                user.getDisplayName(), user.getEmail());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword()));

        User user = userService.getByUsername(request.getUsername());

        UserDetails userDetails = new org.springframework.security.core.userdetails.User(
                user.getUsername(), user.getPassword(), java.util.List.of());
        String token = jwtUtil.generateToken(userDetails);

        AuthResponse response = new AuthResponse(token, user.getId(), user.getUsername(),
                user.getDisplayName(), user.getEmail());
        return ResponseEntity.ok(response);
    }
}
