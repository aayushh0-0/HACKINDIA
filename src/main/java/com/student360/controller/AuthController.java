package com.student360.controller;

import com.student360.dto.LoginRequest;
import com.student360.dto.RegisterRequest;
import com.student360.dto.SessionResponse;
import com.student360.entity.User;
import com.student360.service.AuthService;
import com.student360.service.CurrentUserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthenticationManager authenticationManager;
    private final CurrentUserService currentUserService;
    private final SecurityContextRepository securityContextRepository =
            new HttpSessionSecurityContextRepository();

    public AuthController(
            AuthService authService,
            AuthenticationManager authenticationManager,
            CurrentUserService currentUserService
    ) {
        this.authService = authService;
        this.authenticationManager = authenticationManager;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken csrfToken) {
        return csrfToken;
    }

    @GetMapping("/me")
    public SessionResponse me() {
        User user = currentUserService.getCurrentUser();
        return currentUserService.buildSessionResponse(user);
    }

    @PostMapping("/register")
    public SessionResponse register(@RequestBody RegisterRequest request) {
        User user = authService.register(request);
        SessionResponse response = currentUserService.buildSessionResponse(user);
        response.setMessage("Registration successful");
        return response;
    }

    @PostMapping("/login")
    public String login(
            @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        return "Login successful";
    }
}
