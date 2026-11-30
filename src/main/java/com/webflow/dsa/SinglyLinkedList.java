package com.webflow.dsa;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

public class SinglyLinkedList<T> {
    public static class Node<T> {
        public T data;
        public Node<T> next;

        public Node(T data) {
            this.data = data;
        }
    }

    private Node<T> head;
    private int size;

    public void insertAtHead(T data) {
        Node<T> node = new Node<>(data);
        node.next = head;
        head = node;
        size++;
    }

    public void append(T data) {
        Node<T> node = new Node<>(data);
        if (head == null) {
            head = node;
        } else {
            Node<T> curr = head;
            while (curr.next != null) {
                curr = curr.next;
            }
            curr.next = node;
        }
        size++;
    }

    public boolean removeIf(Predicate<T> predicate) {
        if (head == null) return false;
        if (predicate.test(head.data)) {
            head = head.next;
            size--;
            return true;
        }
        Node<T> curr = head;
        while (curr.next != null) {
            if (predicate.test(curr.next.data)) {
                curr.next = curr.next.next;
                size--;
                return true;
            }
            curr = curr.next;
        }
        return false;
    }

    public List<T> toList() {
        List<T> result = new ArrayList<>();
        Node<T> curr = head;
        while (curr != null) {
            result.add(curr.data);
            curr = curr.next;
        }
        return result;
    }

    public void clear() {
        head = null;
        size = 0;
    }

    public int size() {
        return size;
    }
}