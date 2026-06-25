package com.taskmaster.controller;

import com.taskmaster.dto.TaskDto;
import com.taskmaster.model.TaskStatus;
import com.taskmaster.model.User;
import com.taskmaster.service.TaskService;
import com.taskmaster.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;
    private final UserService userService;

    @GetMapping
    public ResponseEntity<List<TaskDto>> getAll(@AuthenticationPrincipal UserDetails principal) {
        User user = userService.getByUsername(principal.getUsername());
        return ResponseEntity.ok(taskService.getAllTasksForUser(user));
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Long>> getStats(@AuthenticationPrincipal UserDetails principal) {
        User user = userService.getByUsername(principal.getUsername());
        return ResponseEntity.ok(taskService.getStats(user));
    }

    @PostMapping
    public ResponseEntity<TaskDto> create(@AuthenticationPrincipal UserDetails principal,
                                           @Valid @RequestBody TaskDto dto) {
        User user = userService.getByUsername(principal.getUsername());
        return ResponseEntity.ok(taskService.createTask(user, dto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<TaskDto> update(@AuthenticationPrincipal UserDetails principal,
                                           @PathVariable Long id,
                                           @Valid @RequestBody TaskDto dto) {
        User user = userService.getByUsername(principal.getUsername());
        return ResponseEntity.ok(taskService.updateTask(user, id, dto));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<TaskDto> updateStatus(@AuthenticationPrincipal UserDetails principal,
                                                 @PathVariable Long id,
                                                 @RequestBody Map<String, String> body) {
        User user = userService.getByUsername(principal.getUsername());
        TaskStatus status = TaskStatus.valueOf(body.get("status"));
        return ResponseEntity.ok(taskService.updateStatus(user, id, status));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserDetails principal,
                                        @PathVariable Long id) {
        User user = userService.getByUsername(principal.getUsername());
        taskService.deleteTask(user, id);
        return ResponseEntity.noContent().build();
    }
}
