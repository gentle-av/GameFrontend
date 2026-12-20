export class OnlineUsersWidget {
    constructor(parent, tracker) {
        this.refreshTimer = null;
        this.isOpen = false;
        this.activityLabels = {
            portal: "В меню",
            chess: "Шахматы",
            snake: "Змейка",
            tetris: "Тетрис",
            dungeon: "Подземелье",
            arrows: "Стрелки",
        };
        this.tracker = tracker;
        this.container = document.createElement("div");
        this.container.className = "presence-widget";
        this.toggleBtn = document.createElement("button");
        this.toggleBtn.type = "button";
        this.toggleBtn.className = "presence-badge";
        this.toggleBtn.title = "Пользователи онлайн";
        const badgeDot = document.createElement("span");
        badgeDot.className = "presence-badge__dot";
        this.headerTitle = document.createElement("span");
        this.headerTitle.className = "presence-widget__header";
        this.headerTitle.textContent = "Онлайн (0)";
        this.toggleBtn.append(badgeDot, this.headerTitle);
        this.toggleBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            this.toggleDropdown();
        });
        this.dropdown = document.createElement("div");
        this.dropdown.className = "presence-dropdown hidden";
        this.listElement = document.createElement("ul");
        this.listElement.className = "presence-widget__list";
        this.dropdown.appendChild(this.listElement);
        this.container.append(this.toggleBtn, this.dropdown);
        parent.appendChild(this.container);
        document.addEventListener("click", (event) => {
            if (this.isOpen && !this.container.contains(event.target)) {
                this.closeDropdown();
            }
        });
    }
    start(intervalMs = 15000) {
        void this.refresh();
        if (this.refreshTimer !== null) {
            window.clearInterval(this.refreshTimer);
        }
        this.refreshTimer = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void this.refresh();
            }
        }, intervalMs);
    }
    stop() {
        if (this.refreshTimer !== null) {
            window.clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }
    async refresh() {
        const users = await this.tracker.fetchOnlineUsers();
        this.render(users);
    }
    destroy() {
        this.stop();
        this.container.remove();
    }
    toggleDropdown() {
        this.isOpen = !this.isOpen;
        this.dropdown.classList.toggle("hidden", !this.isOpen);
        this.toggleBtn.classList.toggle("active", this.isOpen);
    }
    closeDropdown() {
        this.isOpen = false;
        this.dropdown.classList.add("hidden");
        this.toggleBtn.classList.remove("active");
    }
    render(users) {
        this.headerTitle.textContent = `Онлайн (${users.length})`;
        this.listElement.innerHTML = "";
        if (users.length === 0) {
            const empty = document.createElement("li");
            empty.className = "presence-widget__empty";
            empty.textContent = "Нет активных пользователей";
            this.listElement.appendChild(empty);
            return;
        }
        for (const user of users) {
            const item = document.createElement("li");
            item.className = "presence-widget__item";
            const dot = document.createElement("span");
            dot.className = `presence-widget__dot presence-widget__dot--${user.state}`;
            const name = document.createElement("span");
            name.className = "presence-widget__username";
            name.textContent = user.username;
            const activity = document.createElement("span");
            activity.className = "presence-widget__activity";
            activity.textContent =
                this.activityLabels[user.activity] ?? user.activity;
            item.appendChild(dot);
            item.appendChild(name);
            item.appendChild(activity);
            this.listElement.appendChild(item);
        }
    }
}
//# sourceMappingURL=OnlineUsersWidget.js.map