<template>
  <div class="nf">
    <div class="nf__card card">
      <div class="nf__code num">404</div>
      <h1 class="nf__title">这一页好像走丢了</h1>
      <p class="nf__desc">你访问的地址不存在，或者已经被移动到了别处。</p>
      <router-link to="/dashboard" class="btn btn-primary nf__btn">回到概览</router-link>
    </div>
  </div>
</template>

<style scoped>
.nf {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  background:
    radial-gradient(circle at 12% 8%, #e0e7ff 0%, rgba(224, 231, 255, 0) 46%),
    radial-gradient(circle at 92% 92%, #ede9fe 0%, rgba(237, 233, 254, 0) 44%),
    var(--bg);
}

.nf__card {
  width: 100%;
  max-width: 420px;
  padding: 44px 32px 38px;
  text-align: center;
}

.nf__code {
  font-size: 76px;
  font-weight: 800;
  line-height: 1;
  background: var(--primary-grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.nf__title {
  margin-top: 14px;
  font-size: 21px;
  font-weight: 800;
}

.nf__desc {
  margin-top: 8px;
  font-size: 13.5px;
  color: var(--text-3);
}

.nf__btn {
  margin-top: 24px;
  padding: 0 26px;
}
</style>