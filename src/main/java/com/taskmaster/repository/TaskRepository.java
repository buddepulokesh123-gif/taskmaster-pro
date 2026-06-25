package com.taskmaster.repository;

import com.taskmaster.model.Task;
import com.taskmaster.model.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
    List<Task> findByOwnerIdAndStatusOrderByCreatedAtDesc(Long ownerId, TaskStatus status);
    long countByOwnerIdAndStatus(Long ownerId, TaskStatus status);
}
