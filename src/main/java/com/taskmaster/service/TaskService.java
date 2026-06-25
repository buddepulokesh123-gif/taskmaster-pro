package com.taskmaster.service;

import com.taskmaster.dto.TaskDto;
import com.taskmaster.model.Task;
import com.taskmaster.model.TaskPriority;
import com.taskmaster.model.TaskStatus;
import com.taskmaster.model.User;
import com.taskmaster.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public List<TaskDto> getAllTasksForUser(User user) {
        return taskRepository.findByOwnerIdOrderByCreatedAtDesc(user.getId())
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    public TaskDto createTask(User user, TaskDto dto) {
        Task task = new Task();
        applyDtoToEntity(dto, task);
        task.setOwner(user);

        Task saved = taskRepository.save(task);
        TaskDto result = toDto(saved);

        broadcast(user.getId(), "CREATED", result);
        return result;
    }

    public TaskDto updateTask(User user, Long taskId, TaskDto dto) {
        Task task = getOwnedTask(user, taskId);
        applyDtoToEntity(dto, task);

        Task saved = taskRepository.save(task);
        TaskDto result = toDto(saved);

        broadcast(user.getId(), "UPDATED", result);
        return result;
    }

    public TaskDto updateStatus(User user, Long taskId, TaskStatus status) {
        Task task = getOwnedTask(user, taskId);
        task.setStatus(status);

        Task saved = taskRepository.save(task);
        TaskDto result = toDto(saved);

        broadcast(user.getId(), "UPDATED", result);
        return result;
    }

    public void deleteTask(User user, Long taskId) {
        Task task = getOwnedTask(user, taskId);
        taskRepository.delete(task);

        Map<String, Object> payload = new HashMap<>();
        payload.put("id", taskId);
        broadcast(user.getId(), "DELETED", payload);
    }

    public Map<String, Long> getStats(User user) {
        Map<String, Long> stats = new HashMap<>();
        stats.put("todo", taskRepository.countByOwnerIdAndStatus(user.getId(), TaskStatus.TODO));
        stats.put("inProgress", taskRepository.countByOwnerIdAndStatus(user.getId(), TaskStatus.IN_PROGRESS));
        stats.put("done", taskRepository.countByOwnerIdAndStatus(user.getId(), TaskStatus.DONE));
        return stats;
    }

    // ---- helpers ----

    private Task getOwnedTask(User user, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found"));
        if (!task.getOwner().getId().equals(user.getId())) {
            throw new SecurityException("You do not have access to this task");
        }
        return task;
    }

    private void applyDtoToEntity(TaskDto dto, Task task) {
        task.setTitle(dto.getTitle());
        task.setDescription(dto.getDescription());
        task.setStatus(dto.getStatus() != null ? dto.getStatus() : TaskStatus.TODO);
        task.setPriority(dto.getPriority() != null ? dto.getPriority() : TaskPriority.MEDIUM);
        task.setDueDate(dto.getDueDate());
    }

    private TaskDto toDto(Task task) {
        TaskDto dto = new TaskDto();
        dto.setId(task.getId());
        dto.setTitle(task.getTitle());
        dto.setDescription(task.getDescription());
        dto.setStatus(task.getStatus());
        dto.setPriority(task.getPriority());
        dto.setDueDate(task.getDueDate());
        dto.setCreatedAt(task.getCreatedAt());
        dto.setUpdatedAt(task.getUpdatedAt());
        return dto;
    }

    private void broadcast(Long userId, String action, Object payload) {
        Map<String, Object> message = new HashMap<>();
        message.put("action", action);
        message.put("data", payload);
        messagingTemplate.convertAndSend("/topic/tasks/" + userId, message);
    }
}
