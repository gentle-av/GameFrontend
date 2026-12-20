export class OnlineUsersWidget {
    constructor(parent, tracker) {
        this.refreshTimer = null;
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
        this.headerTitle = document.createElement("div");
        this.headerTitle.className = "presence-widget__header";
        this.headerTitle.textContent = "Онлайн (0)";
        this.listElement = document.createElement("ul");
        this.listElement.className = "presence-widget__list";
        this.container.appendChild(this.headerTitle);
        this.container.appendChild(this.listElement);
        parent.appendChild(this.container);
    }
    start(intervalMs = 15000) {
        this.refresh();
        if (this.refreshTimer !== null) {
            window.clearInterval(this.refreshTimer);
        }
        this.refreshTimer = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                this.refresh();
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
    render(users) {
        this.headerTitle.textContent = `Онлайн (${users.length})`;
        this.listElement.innerHTML = "";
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